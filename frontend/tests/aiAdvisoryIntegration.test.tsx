/**
 * Phase 2.0 — Frontend AI Advisory Integration & Independence Tests
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import i18n from "../src/shared/i18n";
import { AiAdvisoryPanel } from "../src/components/AiAdvisoryPanel";
import {
  aiAdvisoryService,
  AI_UNAVAILABLE_MESSAGE,
} from "../src/shared/services/aiAdvisoryService";
import { User } from "firebase/auth";

describe("Phase 2.0 — Coordinator AI Advisory Integration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  const mockUser = {
    uid: "coord-1",
    getIdToken: vi.fn().mockResolvedValue("mock-firebase-id-token"),
  } as unknown as User;

  it("blocks non-coordinators from calling aiAdvisoryService", async () => {
    await expect(
      aiAdvisoryService.analyzeCaseDescription(
        { id: "case-1", originalMessage: "Fire in building." },
        mockUser,
        false
      )
    ).rejects.toThrow("Coordinator authentication is required");
  });

  it("returns graceful unavailable error when proxy URL is unconfigured", async () => {
    vi.stubEnv("VITE_AI_PROXY_URL", "");
    await expect(
      aiAdvisoryService.analyzeCaseDescription(
        { id: "case-1", originalMessage: "Fire in building." },
        mockUser,
        true
      )
    ).rejects.toThrow(AI_UNAVAILABLE_MESSAGE);
  });

  it("never sends contact, medical_details, or address_text in proxy payload", async () => {
    vi.stubEnv("VITE_AI_PROXY_URL", "https://worker.example");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          advisory: true,
          model: "gemini-3.5-flash-lite",
          suggested_category: "fire",
          category_provenance: "stated",
          suggested_taxonomy: {
            resqnet_category: "fire",
            urgency_recommendation: "CRITICAL",
            urgency_provenance: "inferred",
          },
          extracted_casualty_count: { value: null, provenance: "unknown" },
          incident_summary: "Building fire reported.",
          missing_information: [],
          uncertainty_indicators: [],
          safety_warnings: ["Advisory only."],
        }),
        { status: 200 }
      )
    );

    const result = await aiAdvisoryService.analyzeCaseDescription(
      { id: "case-99", originalMessage: "Fire on 3rd floor." },
      mockUser,
      true
    );

    expect(result.advisory).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const bodyStr = String(fetchSpy.mock.calls[0][1]?.body);
    expect(bodyStr).not.toContain("contact");
    expect(bodyStr).not.toContain("medical_details");
    expect(bodyStr).not.toContain("address_text");
  });

  it("renders nothing for citizens and renders advisory panel + fallback for coordinators", async () => {
    const { container, rerender } = render(
      <I18nextProvider i18n={i18n}>
        <AiAdvisoryPanel
          caseItem={{ id: "c1", originalMessage: "Flood water rising fast." }}
          user={mockUser}
          isCoordinator={false}
        />
      </I18nextProvider>
    );
    expect(container.firstChild).toBeNull();

    vi.stubEnv("VITE_AI_PROXY_URL", "");
    rerender(
      <I18nextProvider i18n={i18n}>
        <AiAdvisoryPanel
          caseItem={{ id: "c1", originalMessage: "Flood water rising fast." }}
          user={mockUser}
          isCoordinator={true}
        />
      </I18nextProvider>
    );

    const btn = screen.getByRole("button");
    fireEvent.click(btn);
    await waitFor(() => {
      expect(screen.getByRole("status")).toBeInTheDocument();
    });
  });
});
