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
  AiAdvisoryClientError,
  AI_UNAVAILABLE_MESSAGE,
  getProxyBaseUrl,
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
          suggested_resources: ["rescue_team", "ambulance"],
          incident_summary: "Building fire reported.",
          reasoning: "Active fire on 3rd floor warrants immediate rescue and medical support.",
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
    expect(result.suggested_resources).toEqual(["rescue_team", "ambulance"]);
    expect(result.reasoning).toContain("Active fire");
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

  it("normalizes VITE_AI_PROXY_URL with trailing slash, quotes, or /api/analyze suffix", () => {
    vi.stubEnv(
      "VITE_AI_PROXY_URL",
      ' "https://resqnet-ai-proxy.resqnet-utsha.workers.dev/api/analyze/" '
    );
    expect(getProxyBaseUrl()).toBe(
      "https://resqnet-ai-proxy.resqnet-utsha.workers.dev"
    );
  });

  it("surfaces DESCRIPTION_TOO_SHORT without calling fetch or leaking PII", async () => {
    vi.stubEnv(
      "VITE_AI_PROXY_URL",
      "https://resqnet-ai-proxy.resqnet-utsha.workers.dev"
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(
      aiAdvisoryService.analyzeCaseDescription(
        { id: "case-short", originalMessage: "Help" },
        mockUser,
        true
      )
    ).rejects.toBeInstanceOf(AiAdvisoryClientError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("supports backward-compatible 8-key Worker responses and never logs Firebase tokens", async () => {
    vi.stubEnv(
      "VITE_AI_PROXY_URL",
      "https://resqnet-ai-proxy.resqnet-utsha.workers.dev"
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          advisory: true,
          model: "gemini-3.5-flash-lite",
          suggested_category: "flood",
          category_provenance: "stated",
          suggested_taxonomy: {
            resqnet_category: "flood",
            urgency_recommendation: "HIGH",
            urgency_provenance: "inferred",
          },
          extracted_casualty_count: { value: null, provenance: "unknown" },
          incident_summary: "Flood water rising in village.",
          missing_information: ["District"],
          uncertainty_indicators: [],
          safety_warnings: ["Advisory only."],
        }),
        { status: 200 }
      )
    );

    const result = await aiAdvisoryService.analyzeCaseDescription(
      { id: "case-legacy", originalMessage: "Flood water rising in village." },
      mockUser,
      true
    );
    expect(result.suggested_resources).toEqual([]);
    expect(result.reasoning).toBe("");

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: true, code: "FORBIDDEN_NOT_COORDINATOR" }), {
        status: 403,
      })
    );
    await expect(
      aiAdvisoryService.analyzeCaseDescription(
        { id: "case-403", originalMessage: "Flood water rising in village." },
        mockUser,
        true
      )
    ).rejects.toThrow(AI_UNAVAILABLE_MESSAGE);

    const logged = warnSpy.mock.calls.flat().join(" ");
    expect(logged).toContain("HTTP 403");
    expect(logged).not.toContain("mock-firebase-id-token");
  });
});
