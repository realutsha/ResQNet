/**
 * Strict AI Response Schema Validation & Output Sanitization
 *
 * Rejects malformed JSON, missing/extra fields, invalid enums,
 * invented coordinates, or leaked PII in AI output.
 */
import {
  AdvisoryAnalysisResponse,
  ExtractionProvenance,
  ResQNetCategory,
  UrgencyLevel,
} from "./types";

const VALID_CATEGORIES = new Set<ResQNetCategory>([
  "flood",
  "cyclone",
  "storm",
  "landslide",
  "fire",
  "building_collapse",
  "medical",
  "other",
  "UNKNOWN",
]);

const VALID_URGENCY = new Set<UrgencyLevel>([
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
  "UNKNOWN",
]);

const VALID_PROVENANCE = new Set<ExtractionProvenance>([
  "stated",
  "inferred",
  "unknown",
]);

const EXPECTED_KEYS = new Set([
  "suggested_category",
  "category_provenance",
  "suggested_taxonomy",
  "extracted_casualty_count",
  "incident_summary",
  "missing_information",
  "uncertainty_indicators",
  "safety_warnings",
]);

export class SchemaValidationError extends Error {
  public readonly code = "AI_SCHEMA_INVALID";
  constructor(message: string) {
    super(message);
  }
}

function containsPiiOrCoordinates(text: string): boolean {
  // Reject phone numbers, emails, or GPS coordinate pairs in output strings
  if (/(?:\+?88)?01[3-9]\d{8}/.test(text)) return true;
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text)) return true;
  if (/\b2[0-7]\.\d{3,}\s*,\s*(?:8[89]|9[0-3])\.\d{3,}\b/.test(text)) return true;
  return false;
}

export function validateAndBuildAdvisoryResponse(
  rawJsonText: string,
  modelId: string
): AdvisoryAnalysisResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    throw new SchemaValidationError("AI returned invalid JSON.");
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new SchemaValidationError("AI output root must be a JSON object.");
  }

  const obj = parsed as Record<string, unknown>;
  const keys = Object.keys(obj);
  for (const reqKey of EXPECTED_KEYS) {
    if (!keys.includes(reqKey)) {
      throw new SchemaValidationError(`Missing required field: ${reqKey}`);
    }
  }
  for (const key of keys) {
    if (!EXPECTED_KEYS.has(key)) {
      throw new SchemaValidationError(`Unexpected extra field in AI output: ${key}`);
    }
  }

  const suggestedCategory = obj.suggested_category as ResQNetCategory;
  if (!VALID_CATEGORIES.has(suggestedCategory)) {
    throw new SchemaValidationError(`Invalid suggested_category: ${String(obj.suggested_category)}`);
  }

  const categoryProvenance = obj.category_provenance as ExtractionProvenance;
  if (!VALID_PROVENANCE.has(categoryProvenance)) {
    throw new SchemaValidationError(`Invalid category_provenance: ${String(obj.category_provenance)}`);
  }

  const tax = obj.suggested_taxonomy as Record<string, unknown>;
  if (typeof tax !== "object" || tax === null || Array.isArray(tax)) {
    throw new SchemaValidationError("suggested_taxonomy must be an object.");
  }
  const taxKeys = Object.keys(tax);
  if (
    taxKeys.length !== 3 ||
    !VALID_CATEGORIES.has(tax.resqnet_category as ResQNetCategory) ||
    !VALID_URGENCY.has(tax.urgency_recommendation as UrgencyLevel) ||
    !VALID_PROVENANCE.has(tax.urgency_provenance as ExtractionProvenance)
  ) {
    throw new SchemaValidationError("Invalid suggested_taxonomy fields.");
  }

  const cas = obj.extracted_casualty_count as Record<string, unknown>;
  if (typeof cas !== "object" || cas === null || Array.isArray(cas)) {
    throw new SchemaValidationError("extracted_casualty_count must be an object.");
  }
  const casKeys = Object.keys(cas);
  const casVal = cas.value;
  const casProv = cas.provenance as ExtractionProvenance;
  if (
    casKeys.length !== 2 ||
    !VALID_PROVENANCE.has(casProv) ||
    (casVal !== null && (typeof casVal !== "number" || !Number.isInteger(casVal) || casVal < 0))
  ) {
    throw new SchemaValidationError("Invalid extracted_casualty_count.");
  }
  if (casVal !== null && casProv === "unknown") {
    throw new SchemaValidationError("Non-null casualty count cannot have unknown provenance.");
  }

  if (typeof obj.incident_summary !== "string" || obj.incident_summary.trim().length === 0) {
    throw new SchemaValidationError("incident_summary must be a non-empty string.");
  }
  if (containsPiiOrCoordinates(obj.incident_summary)) {
    throw new SchemaValidationError("AI output contained prohibited PII or coordinates.");
  }

  const checkStringArray = (val: unknown, name: string): string[] => {
    if (!Array.isArray(val) || !val.every((item) => typeof item === "string")) {
      throw new SchemaValidationError(`${name} must be an array of strings.`);
    }
    for (const item of val) {
      if (containsPiiOrCoordinates(item)) {
        throw new SchemaValidationError(`${name} contained prohibited PII or coordinates.`);
      }
    }
    return val;
  };

  const missingInfo = checkStringArray(obj.missing_information, "missing_information");
  const uncertainty = checkStringArray(obj.uncertainty_indicators, "uncertainty_indicators");
  const warnings = checkStringArray(obj.safety_warnings, "safety_warnings");

  const mandatoryWarning = "Advisory only. Human coordinator must verify before priority or dispatch.";
  if (!warnings.some((w) => w.toLowerCase().includes("advisory"))) {
    warnings.unshift(mandatoryWarning);
  }

  return {
    advisory: true,
    model: modelId,
    suggested_category: suggestedCategory,
    category_provenance: categoryProvenance,
    suggested_taxonomy: {
      resqnet_category: tax.resqnet_category as ResQNetCategory,
      urgency_recommendation: tax.urgency_recommendation as UrgencyLevel,
      urgency_provenance: tax.urgency_provenance as ExtractionProvenance,
    },
    extracted_casualty_count: {
      value: casVal as number | null,
      provenance: casProv,
    },
    incident_summary: obj.incident_summary.trim(),
    missing_information: missingInfo,
    uncertainty_indicators: uncertainty,
    safety_warnings: warnings,
  };
}
