/**
 * Sanitization, URL validation, and tracking token helpers for ResQNet.
 */

export const DEFAULT_MAP_TILE_URL =
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "/": "&#x2F;",
};

/**
 * Escapes HTML special characters to prevent XSS in raw HTML contexts
 * such as Leaflet popups.
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value).replace(/[&<>"'/]/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Validates that a tracking token is an unguessable 24-character base62 string.
 * Prevents generating broken `/track?token=` links from empty or malformed tokens.
 */
export function isValidTrackingToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9]{24}$/.test(token.trim());
}

/**
 * Resolves a safe map tile URL template from VITE_MAP_TILE_URL, falling back
 * to OpenStreetMap HTTPS tiles if missing, malformed, or using an unsafe scheme.
 */
export function resolveSafeMapTileUrl(rawUrl?: string): string {
  const candidate = rawUrl?.trim();
  if (!candidate) {
    return DEFAULT_MAP_TILE_URL;
  }

  // Strip template placeholders before URL parsing
  const probe = candidate.replace(/\{(s|x|y|z|r)\}/g, "0");
  try {
    const parsed = new URL(probe);
    const isHttps = parsed.protocol === "https:";
    const isLocalHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");

    if (!isHttps && !isLocalHttp) {
      return DEFAULT_MAP_TILE_URL;
    }

    if (
      !candidate.includes("{z}") ||
      !candidate.includes("{x}") ||
      !candidate.includes("{y}")
    ) {
      return DEFAULT_MAP_TILE_URL;
    }

    return candidate;
  } catch {
    return DEFAULT_MAP_TILE_URL;
  }
}
