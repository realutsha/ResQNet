import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "../src/App";
import { DemoBanner } from "../src/components/DemoBanner";
import { isDemoModeEnabled } from "../src/shared/api/firebase";
import { toBanglaDigits } from "../src/shared/i18n";

describe("Frontend Foundation & Health Checks", () => {
  it("hides demo banner by default when VITE_DEMO_MODE is not enabled", () => {
    render(<App />);
    const banners = screen.getAllByRole("banner");
    expect(banners.length).toBeGreaterThan(0);
    expect(screen.queryByText(/DEMO SHOWCASE MODE/i)).not.toBeInTheDocument();
    expect(isDemoModeEnabled(undefined)).toBe(false);
    expect(isDemoModeEnabled("false")).toBe(false);
  });

  it("renders demo banner when explicitly enabled", () => {
    expect(isDemoModeEnabled("true")).toBe(true);
    render(<DemoBanner show={true} />);
    expect(screen.getByText("Demo")).toBeInTheDocument();
  });

  it("renders 999 national emergency disclaimer", () => {
    render(<App />);
    const notices = screen.getAllByText(/৯৯৯/);
    expect(notices.length).toBeGreaterThan(0);
    expect(notices[0]).toBeInTheDocument();
  });

  it("correctly converts Latin numerals to Bengali digits when locale is bn", () => {
    expect(toBanglaDigits(999, "bn")).toBe("৯৯৯");
    expect(toBanglaDigits("12345", "bn")).toBe("১২৩৪৫");
    expect(toBanglaDigits("12345", "en")).toBe("12345");
  });
});
