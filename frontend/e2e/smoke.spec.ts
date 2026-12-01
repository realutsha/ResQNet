import { test, expect } from "@playwright/test";

test.describe("ResQNet Production-Readiness E2E Smoke Suite", () => {
  test("1. Landing dashboard renders without demo banner, shows 999 notice, and toggles bn/en", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");

    // Wait for dashboard header to render
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Production safety: misleading Demo Banner must NOT be shown
    await expect(page.getByText(/DEMO SHOWCASE MODE/i)).toHaveCount(0);
    await expect(page.getByText(/ডেমো মোড সক্রিয়/i)).toHaveCount(0);

    // 999 Emergency notice must be visible in Bengali (default)
    await expect(page.getByText(/৯৯৯/).first()).toBeVisible();

    // Switch language from Bengali to English
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByText("Operations Dashboard")).toBeVisible();

    // Switch back to Bengali
    await page.getByRole("button", { name: "বাংলা" }).click();
    await expect(page.getByText("অপারেশনস ড্যাশবোর্ড")).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test("2. Victim emergency report writes to Firestore Emulator, tracks via 24-char token with zero PII, and renders on Map without broken links", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/report");
    await page.getByRole("button", { name: "English" }).click();

    // Fill emergency report form
    await page.getByPlaceholder("e.g. Mohammad Arif (or leave blank if urgent)").fill("Test Victim");
    await page.getByPlaceholder("01XXXXXXXXX").fill("01712345678");
    await page.getByPlaceholder("e.g. Parshuram, Feni or Roumari, Kurigram").fill("Parshuram Bazar");
    await page
      .getByPlaceholder("Describe immediate dangers, water levels, injuries, or stranded persons...")
      .fill("Flood water rising rapidly around school shelter.");

    await page.getByRole("button", { name: "Submit Emergency Report" }).click();

    // Expect Firestore commit confirmation screen with RQ-XXXXXX & 24-char tracking token
    await expect(page.getByText("Emergency Report Submitted Successfully")).toBeVisible();
    const refLocator = page.locator("div.text-2xl.font-mono");
    await expect(refLocator).toHaveText(/^RQ-[2345679ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    const referenceCode = (await refLocator.textContent())?.trim() ?? "";
    expect(referenceCode).toMatch(/^RQ-/);

    // Navigate to Track Case page via the CTA button
    await page.getByRole("button", { name: "Track This Request" }).click();
    await expect(page).toHaveURL(/\/track\?token=[A-Za-z0-9]{24}/);

    // Verify public tracking view shows reference & status, and ZERO victim PII
    await expect(page.getByText(referenceCode)).toBeVisible();
    await expect(page.getByText("Feni")).toBeVisible();
    await expect(page.getByText("01712345678")).toHaveCount(0);
    await expect(page.getByText("Test Victim")).toHaveCount(0);

    // Navigate to MapPage and verify marker/sidebar entry & no broken /track?token= links
    await page.goto("/map");
    await expect(page.getByText(referenceCode)).toBeVisible();

    const brokenTrackLinks = await page.locator('a[href="/track?token="]').count();
    expect(brokenTrackLinks).toBe(0);

    // Verify ReportsPage public view also lists reference without PII
    await page.goto("/reports");
    await expect(page.getByText(referenceCode)).toBeVisible();
    await expect(page.getByText("01712345678")).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test("3. Protected coordinator routes fail closed and resources page hides admin actions for unauthenticated visitors", async ({
    page,
  }) => {
    await page.goto("/coordinator");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/ops");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/resources");
    await expect(page.getByText("Add New Resource")).toHaveCount(0);
  });

  test("4. Mobile 375x812 viewport renders cleanly without horizontal overflow and handles deep-link routes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/track");

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Toggle mobile drawer
    await page.getByRole("button", { name: "Toggle navigation menu" }).click();
    await expect(page.getByRole("link", { name: /Sign In|সাইন ইন/ })).toBeVisible();
  });
});
