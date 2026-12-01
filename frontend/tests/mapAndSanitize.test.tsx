import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import L from "leaflet";
import { QuerySnapshot, DocumentData } from "firebase/firestore";
import {
  escapeHtml,
  isValidTrackingToken,
  resolveSafeMapTileUrl,
  DEFAULT_MAP_TILE_URL,
} from "../src/shared/utils/sanitize";
import { MapPage } from "../src/pages/MapPage";
import { caseService } from "../src/shared/services/caseService";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en", changeLanguage: vi.fn() },
  }),
}));

describe("Sanitization, Tile URL & Tracking Token Helpers", () => {
  it("escapes HTML injection payloads in Leaflet popup fields", () => {
    const xss = `<img src=x onerror="alert('xss')"> & 'test' /`;
    const escaped = escapeHtml(xss);
    expect(escaped).not.toContain("<");
    expect(escaped).not.toContain(">");
    expect(escaped).not.toContain('"');
    expect(escaped).toContain("&lt;img");
    expect(escaped).toContain("&amp;");
    expect(escaped).toContain("&#39;test&#39;");
    expect(escaped).toContain("&#x2F;");
  });

  it("validates 24-character base62 tracking tokens strictly", () => {
    expect(isValidTrackingToken("AbCdEfGhIjKlMnOpQrStUv12")).toBe(true);
    expect(isValidTrackingToken("")).toBe(false);
    expect(isValidTrackingToken("short-token")).toBe(false);
    expect(isValidTrackingToken("AbCdEfGhIjKlMnOpQrStU!@#")).toBe(false);
    expect(isValidTrackingToken(null)).toBe(false);
  });

  it("resolves safe VITE_MAP_TILE_URL and rejects unsafe schemes", () => {
    expect(resolveSafeMapTileUrl(undefined)).toBe(DEFAULT_MAP_TILE_URL);
    expect(resolveSafeMapTileUrl("")).toBe(DEFAULT_MAP_TILE_URL);
    expect(resolveSafeMapTileUrl("javascript:alert(1)")).toBe(DEFAULT_MAP_TILE_URL);
    expect(resolveSafeMapTileUrl("http://evil.example/{z}/{x}/{y}.png")).toBe(
      DEFAULT_MAP_TILE_URL
    );
    expect(resolveSafeMapTileUrl("https://tiles.example.org/missing-placeholders.png")).toBe(
      DEFAULT_MAP_TILE_URL
    );
    expect(
      resolveSafeMapTileUrl("https://a.tile.openstreetmap.org/{z}/{x}/{y}.png")
    ).toBe("https://a.tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(resolveSafeMapTileUrl("http://localhost:8085/{z}/{x}/{y}.png")).toBe(
      "http://localhost:8085/{z}/{x}/{y}.png"
    );
  });
});

describe("MapPage Tile Error & Popup Safety", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("displays non-blocking warning banner on Leaflet tileerror event", async () => {
    const handlers: Record<string, () => void> = {};
    interface MockTileLayer {
      on: (event: string, cb: () => void) => MockTileLayer;
      off: () => void;
      addTo: () => void;
    }
    const mockTileLayer: MockTileLayer = {
      on: vi.fn((event: string, cb: () => void): MockTileLayer => {
        handlers[event] = cb;
        return mockTileLayer;
      }),
      off: vi.fn(),
      addTo: vi.fn(),
    };
    const mockMap = {
      remove: vi.fn(),
      flyTo: vi.fn(),
    };

    vi.spyOn(L, "map").mockReturnValue(mockMap as unknown as L.Map);
    vi.spyOn(L, "tileLayer").mockReturnValue(mockTileLayer as unknown as L.TileLayer);
    vi.spyOn(caseService, "subscribeToPublicCases").mockImplementation((cb) => {
      cb({ docs: [] } as unknown as QuerySnapshot<DocumentData>);
      return () => {};
    });

    render(
      <BrowserRouter>
        <MapPage />
      </BrowserRouter>
    );

    expect(handlers.tileerror).toBeDefined();
    handlers.tileerror();

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("map.tileErrorWarning");
    });

    handlers.tileload();
    await waitFor(() => {
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
  });
});
