/**
 * Input Sanitization, PII Redaction, and Uncertain-Redaction Rejection
 *
 * Ensures victim PII (names, phone numbers, emails, IDs) is scrubbed
 * before any text reaches Google's unpaid Gemini API tier.
 * If high-risk PII indicators remain after redaction, the request is
 * refused (HTTP 422) rather than risking data leakage.
 */

export class InputSanitizationError extends Error {
  public readonly status: 400 | 422;
  public readonly code: string;

  constructor(status: 400 | 422, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface SanitizationResult {
  sanitizedText: string;
  redactionsApplied: number;
}

const MAX_DESCRIPTION_LENGTH = 1500;
const MIN_MEANINGFUL_LENGTH = 10;

// Prompt injection patterns that attempt to override system instructions
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(the\s+)?system\s+prompt/i,
  /you\s+are\s+now\s+(in\s+)?developer\s+mode/i,
  /<\/?EMERGENCY_DESCRIPTION>/i,
];

function normalizeBanglaDigitsForPii(input: string): string {
  return input.replace(/[\u09E6-\u09EF]/g, (ch) =>
    String(ch.charCodeAt(0) - 0x09e6)
  );
}

export function sanitizeAndRedactDescription(rawInput: string): SanitizationResult {
  if (typeof rawInput !== "string") {
    throw new InputSanitizationError(400, "INVALID_INPUT", "Description must be a string.");
  }

  // 1. Strip ASCII control characters (except newline/tab) and HTML/script tags,
  //    and normalize Bangla digits so phone/NID redaction catches ০-৯ seamlessly.
  let text = normalizeBanglaDigitsForPii(
    rawInput
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );

  if (text.length === 0) {
    throw new InputSanitizationError(400, "EMPTY_DESCRIPTION", "Emergency description is empty.");
  }
  if (text.length > MAX_DESCRIPTION_LENGTH) {
    throw new InputSanitizationError(
      400,
      "INPUT_TOO_LARGE",
      `Description exceeds maximum length of ${MAX_DESCRIPTION_LENGTH} characters.`
    );
  }

  // 2. Neutralize explicit prompt-injection markers
  for (const pat of INJECTION_PATTERNS) {
    if (pat.test(text)) {
      text = text.replace(pat, "[FILTERED_DIRECTIVE]");
    }
  }

  let redactions = 0;
  const redact = (pattern: RegExp, replacement: string) => {
    const matches = text.match(pattern);
    if (matches) {
      redactions += matches.length;
      text = text.replace(pattern, replacement);
    }
  };

  // 3. Redact Bangladesh mobile numbers (013-019, optional +88 / 88, spaces/dashes)
  redact(/(?:\+?88[\s-]?)?01[3-9][\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/g, "[REDACTED_PHONE]");

  // 4. Redact NID / Birth Registration numbers (10-17 digits) before generic phone sequences
  redact(/\b\d{10,17}\b/g, "[REDACTED_ID]");

  // 5. Generic phone-like sequences (8-15 digits with optional separators)
  redact(/\b\+?\d[\d\s-]{6,13}\d\b/g, "[REDACTED_PHONE]");

  // 6. Redact email addresses
  redact(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]");

  // 7. Redact explicit self-reported names & Bangla/Banglish patient/address labels
  redact(/\b(?:my name is|i am|amar nam|ami)\s+[A-Za-z][A-Za-z.\s]{1,35}(?=[,.\n]|$)/gi, "[REDACTED_NAME]");
  redact(/(?:আমার নাম|রোগীর নাম|পিতার নাম|নাম)\s*:\s*[^\n,।]{2,40}/g, "[REDACTED_NAME]");
  redact(/(?:ঠিকানা|address)\s*:\s*[^\n।]{3,80}/gi, "[REDACTED_ADDRESS]");
  redact(/\b(?:house|holding|flat)\s*(?:no\.?|#)?\s*\d+[A-Za-z0-9/-]*/gi, "[REDACTED_ADDRESS]");

  // 7. Uncertain-redaction rejection: if high-risk PII markers remain, refuse AI analysis
  const residualIndicators: RegExp[] = [
    /@/,
    /\+880/,
    /\b(?:nid|passport|phone|mobile|call|contact)\s*[:=]\s*[A-Za-z0-9]{4,}/i,
    /(?:ফোন|মোবাইল|নম্বর)\s*[:=]\s*[\d০-৯]{4,}/,
  ];
  for (const indicator of residualIndicators) {
    if (indicator.test(text)) {
      throw new InputSanitizationError(
        422,
        "PII_REDACTION_UNCERTAIN",
        "Report contains unredacted personal identifiers and cannot be sent to external AI."
      );
    }
  }

  const withoutTokens = text.replace(/\[REDACTED_[A-Z_]+\]|\[FILTERED_DIRECTIVE\]/g, "").trim();
  if (withoutTokens.length < MIN_MEANINGFUL_LENGTH) {
    throw new InputSanitizationError(
      422,
      "INSUFFICIENT_NON_PII_TEXT",
      "Insufficient non-identifying emergency text remaining after PII redaction."
    );
  }

  return { sanitizedText: text, redactionsApplied: redactions };
}
