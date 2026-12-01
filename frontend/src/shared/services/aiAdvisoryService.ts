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
 */
import { User } from "firebase/auth";
import { FirestoreCase } from "../types/case";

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
  incident_summary: string;
  missing_information: string[];
  uncertainty_indicators: string[];
  safety_warnings: string[];
}

export const AI_UNAVAILABLE_MESSAGE =
  "AI analysis temporarily unavailable. Continue with manual assessment.";

function getProxyBaseUrl(): string | null {
  const raw = import.meta.env.VITE_AI_PROXY_URL as string | undefined;
  if (!raw || !raw.trim()) {
    return null;
  }
  return raw.trim().replace(/\/+$/, "");
}

function isValidAdvisoryResult(data: unknown): data is AiAdvisoryResult {
  if (typeof data !== "object" || data === null) return false;
  const obj = data as Record<string, unknown>;
  return (
    obj.advisory === true &&
    typeof obj.suggested_category === "string" &&
    typeof obj.incident_summary === "string" &&
    typeof obj.suggested_taxonomy === "object" &&
    obj.suggested_taxonomy !== null &&
    typeof obj.extracted_casualty_count === "object" &&
    obj.extracted_casualty_count !== null &&
    Array.isArray(obj.missing_information) &&
    Array.isArray(obj.uncertainty_indicators) &&
    Array.isArray(obj.safety_warnings)
  );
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
      throw new Error("Coordinator authentication is required for AI analysis.");
    }

    const baseUrl = getProxyBaseUrl();
    if (!baseUrl) {
      throw new Error(AI_UNAVAILABLE_MESSAGE);
    }

    const sanitizedDescription = (caseItem.originalMessage || "").trim();
    if (sanitizedDescription.length < 10) {
      throw new Error(AI_UNAVAILABLE_MESSAGE);
    }

    let idToken: string;
    try {
      idToken = await user.getIdToken();
    } catch {
      throw new Error(AI_UNAVAILABLE_MESSAGE);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);

    try {
      const resp = await fetch(`${baseUrl}/api/analyze`, {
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
        throw new Error(AI_UNAVAILABLE_MESSAGE);
      }

      const json = (await resp.json()) as unknown;
      if (!isValidAdvisoryResult(json)) {
        throw new Error(AI_UNAVAILABLE_MESSAGE);
      }

      return json;
    } catch {
      throw new Error(AI_UNAVAILABLE_MESSAGE);
    } finally {
      clearTimeout(timer);
    }
  },
};
