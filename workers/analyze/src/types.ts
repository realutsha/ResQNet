/**
 * ResQNet AI Proxy — Strict Domain & Environment Types
 */

export type ResQNetCategory =
  | "flood"
  | "cyclone"
  | "storm"
  | "landslide"
  | "fire"
  | "building_collapse"
  | "medical"
  | "other"
  | "UNKNOWN";

export type UrgencyLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNKNOWN";

export type ExtractionProvenance = "stated" | "inferred" | "unknown";

export interface WorkerEnv {
  GEMINI_API_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  GEMINI_MODEL?: string;
  ALLOWED_ORIGIN?: string;
}

export interface AnalyzeRequestBody {
  caseId: string;
  description: string;
  languageHint?: "bn" | "en" | "banglish" | "mixed";
}

export interface ExtractedCasualtyField {
  value: number | null;
  provenance: ExtractionProvenance;
}

export interface AdvisoryAnalysisResponse {
  advisory: true;
  model: string;
  suggested_category: ResQNetCategory;
  category_provenance: ExtractionProvenance;
  suggested_taxonomy: {
    resqnet_category: ResQNetCategory;
    urgency_recommendation: UrgencyLevel;
    urgency_provenance: ExtractionProvenance;
  };
  extracted_casualty_count: ExtractedCasualtyField;
  incident_summary: string;
  missing_information: string[];
  uncertainty_indicators: string[];
  safety_warnings: string[];
}

export interface ProxyErrorResponse {
  error: true;
  code: string;
  message: string;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  iss: string;
  aud: string;
  exp: number;
}
