/**
 * ResQNet Frontend AI Advisory Service (Phase 1.9)
 *
 * Strictly coordinator-only, non-blocking, advisory-only client for the
 * standalone Cloudflare Worker proxy (POST /api/analyze).
 *
 * Invariants:
 * - Zero GEMINI_API_KEY or AI secrets in frontend bundle.
 * - Never sends contact.name, contact.phone, medical_details, or address_text.
 * - Never writes AI results to Firestore.
 * - Fails gracefully with "AI analysis temporarily unavailable. Continue with manual assessment."
 * - Logs only safe diagnostic codes (never Firebase ID tokens, API keys, or PII).
 */
import { User } from "firebase/auth";
import { FirestoreCase } from "../types/case";
import { ResourceCategory } from "../types/resource";

export type AiCategory =
  | "flood"
  | "cyclone"
  | "storm"
  | "landslide"
  | "fire"
  | "building_collapse"
  | "medical"
  | "other"
  | "UNKNOWN";

export type AiUrgency = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNKNOWN";
export type AiProvenance = "stated" | "inferred" | "unknown";

export interface AiAdvisoryResult {
  advisory: true;
  model: string;
  suggested_category: AiCategory;
  category_provenance: AiProvenance;
  suggested_taxonomy: {
    resqnet_category: AiCategory;
    urgency_recommendation: AiUrgency;
    urgency_provenance: AiProvenance;
  };
  extracted_casualty_count: {
    value: number | null;
    provenance: AiProvenance;
  };
  suggested_resources: ResourceCategory[];
  incident_summary: string;
  reasoning: string;
  missing_information: string[];
  uncertainty_indicators: string[];
  safety_warnings: string[];
}

export const AI_UNAVAILABLE_MESSAGE =
  "AI analysis temporarily unavailable. Continue with manual assessment.";

export const AI_DESCRIPTION_TOO_SHORT_MESSAGE =
  "Case description is too short for AI analysis (minimum 10 characters).";

export type AiDiagnosticCode =
  | "NOT_COORDINATOR"
  | "PROXY_URL_MISSING"
  | "PROXY_URL_INVALID"
  | "DESCRIPTION_TOO_SHORT"
  | "TOKEN_ERROR"
  | "HTTP_ERROR"
  | "INVALID_SCHEMA"
  | "NETWORK_OR_TIMEOUT";

export class AiAdvisoryClientError extends Error {
  public readonly code: AiDiagnosticCode;

  constructor(code: AiDiagnosticCode, message: string) {
    super(message);
    this.code = code;
  }
}

export function getProxyBaseUrl(): string | null {
  const raw = import.meta.env.VITE_AI_PROXY_URL as string | undefined;
  if (!raw || !raw.trim()) {
    return null;
  }

  // Strip accidental surrounding quotes, trailing slashes, and trailing /api/analyze
  const cleaned = raw
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api\/analyze$/i, "");

  if (!cleaned) {
    return null;
  }

  try {
    const parsed = new URL(cleaned);
    const isHttps = parsed.protocol === "https:";
    const isLocalHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
    if (!isHttps && !isLocalHttp) {
      console.warn("[ResQNet AI] Invalid VITE_AI_PROXY_URL protocol:", parsed.protocol);
      return null;
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    console.warn("[ResQNet AI] Malformed VITE_AI_PROXY_URL in build environment.");
    return null;
  }
}

function normalizeAdvisoryResult(data: unknown): AiAdvisoryResult | null {
  if (typeof data !== "object" || data === null) return null;
  const obj = data as Record<string, unknown>;
  const hasCoreFields =
    obj.advisory === true &&
    typeof obj.suggested_category === "string" &&
    typeof obj.incident_summary === "string" &&
    typeof obj.suggested_taxonomy === "object" &&
    obj.suggested_taxonomy !== null &&
    typeof obj.extracted_casualty_count === "object" &&
    obj.extracted_casualty_count !== null &&
    Array.isArray(obj.missing_information) &&
    Array.isArray(obj.uncertainty_indicators) &&
    Array.isArray(obj.safety_warnings);

  if (!hasCoreFields) {
    return null;
  }

  return {
    ...(obj as unknown as AiAdvisoryResult),
    suggested_resources: Array.isArray(obj.suggested_resources)
      ? (obj.suggested_resources as ResourceCategory[])
      : [],
    reasoning: typeof obj.reasoning === "string" ? obj.reasoning : "",
  };
}

export const aiAdvisoryService = {
  isConfigured(): boolean {
    return getProxyBaseUrl() !== null;
  },

  /**
   * Requests an advisory-only analysis for a case description.
   * Strictly omits contact, medical_details, and exact address_text.
   */
  async analyzeCaseDescription(
    caseItem: Pick<FirestoreCase, "id" | "originalMessage">,
    user: User | null,
    isCoordinator: boolean
  ): Promise<AiAdvisoryResult> {
    if (!user || !isCoordinator) {
      console.warn("[ResQNet AI] Blocked request: coordinator authorization required.");
      throw new AiAdvisoryClientError(
        "NOT_COORDINATOR",
        "Coordinator authentication is required for AI analysis."
      );
    }

    const baseUrl = getProxyBaseUrl();
    if (!baseUrl) {
      console.warn(
        "[ResQNet AI] Skipping request: VITE_AI_PROXY_URL is missing or invalid in this build."
      );
      throw new AiAdvisoryClientError("PROXY_URL_MISSING", AI_UNAVAILABLE_MESSAGE);
    }

    const sanitizedDescription = (caseItem.originalMessage || "").trim();
    if (sanitizedDescription.length < 10) {
      console.warn(
        `[ResQNet AI] Skipping request: description length (${sanitizedDescription.length}) is below 10 characters.`
      );
      throw new AiAdvisoryClientError(
        "DESCRIPTION_TOO_SHORT",
        AI_DESCRIPTION_TOO_SHORT_MESSAGE
      );
    }

    let idToken: string;
    try {
      idToken = await user.getIdToken();
    } catch (err) {
      const errName = err instanceof Error ? err.name : "UnknownError";
      console.warn(`[ResQNet AI] Failed to retrieve Firebase ID token (${errName}).`);
      throw new AiAdvisoryClientError("TOKEN_ERROR", AI_UNAVAILABLE_MESSAGE);
    }

    const endpoint = `${baseUrl}/api/analyze`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);

    try {
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          caseId: caseItem.id,
          description: sanitizedDescription,
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        let errorCode = "UNKNOWN";
        try {
          const errBody = (await resp.json()) as { code?: unknown };
          if (typeof errBody?.code === "string") {
            errorCode = errBody.code;
          }
        } catch {
          // Ignore non-JSON error body
        }
        console.warn(
          `[ResQNet AI] Worker returned HTTP ${resp.status} (code: ${errorCode}).`
        );
        throw new AiAdvisoryClientError("HTTP_ERROR", AI_UNAVAILABLE_MESSAGE);
      }

      const json = (await resp.json()) as unknown;
      const normalized = normalizeAdvisoryResult(json);
      if (!normalized) {
        console.warn("[ResQNet AI] Worker response failed schema validation.");
        throw new AiAdvisoryClientError("INVALID_SCHEMA", AI_UNAVAILABLE_MESSAGE);
      }

      return normalized;
    } catch (err) {
      if (err instanceof AiAdvisoryClientError) {
        throw err;
      }
      const errName = err instanceof Error ? err.name : "NetworkError";
      console.warn(`[ResQNet AI] Fetch to ${endpoint} failed (${errName}).`);
      throw new AiAdvisoryClientError("NETWORK_OR_TIMEOUT", AI_UNAVAILABLE_MESSAGE);
    } finally {
      clearTimeout(timer);
    }
  },
};
