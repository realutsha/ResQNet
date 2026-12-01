# ResQNet AI — Phase 1.7: Security Design

**Date:** November 29, 2026  
**Scope:** Security specification for the optional `POST /api/analyze` Cloudflare Worker proxy and coordinator-only advisory UI integration.  
**Budget:** ৳0 Permanent (Cloudflare Workers Free Plan + Firebase Spark + Gemini Free Tier).

---

## 1. Threat Modeling (STRIDE Summary)

| Threat | Vector | Impact | Control |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Unauthenticated caller or citizen sends forged `uid` / `role: coordinator` header | Unauthorized AI quota consumption | Verify Firebase RS256 ID token signature via Google JWKS + read `/users/{uid}` from Firestore using caller's token |
| **Tampering** | Prompt injection inside victim `originalMessage` attempts to override system instructions or inject coordinates/counts | Misleading advisory output | Delimit untrusted input in `<EMERGENCY_DESCRIPTION>`, enforce strict JSON schema validation, strip unexpected fields, never auto-write to Firestore |
| **Repudiation** | Coordinator triggers AI and denies action | Audit gap | Log anonymized `{ requestId, uidHash, caseIdHash, status, latencyMs }` without PII; human triage actions still write immutable Firestore `audit_logs` |
| **Information Disclosure** | Victim PII (`contact.name`, `phone`, `medical_details`, `address_text`) sent to Google unpaid Gemini tier or leaked in logs | Privacy violation & Terms breach | Exclude structured PII fields on client + server-side regex PII redaction + uncertain-redaction rejection (`422`) + zero prompt logging |
| **Denial of Service** | Burst requests exhaust Gemini free-tier RPM/RPD (`429`) or Cloudflare 100K/day limit | AI unavailable | Per-coordinator rate limit (`10 req/min`), 1,500-char input cap, `429` circuit breaker, non-blocking deterministic core |
| **Elevation of Privilege** | Citizen or anonymous user accesses `/api/analyze` | Unauthorized privilege use | Server-side Firestore `/users/{uid}.role === "coordinator"` check; reject non-coordinators with `403` |

---

## 2. Authentication Boundaries
- The React frontend **never** establishes or asserts coordinator privileges to the proxy.
- Every request to `POST /api/analyze` MUST include `Authorization: Bearer <Firebase_ID_Token>`.
- Missing, malformed, expired, or invalidly signed tokens are rejected immediately with `HTTP 401`.

---

## 3. Coordinator Authorization
- Valid Firebase Auth authentication proves *identity*, **not** *coordinator privilege*.
- After verifying the ID token (`sub` / `user_id`), the Worker queries Firestore REST API:
  `GET https://firestore.googleapis.com/v1/projects/{PROJECT_ID}/databases/(default)/documents/users/{uid}`
  passing the caller's own `Authorization: Bearer <token>` header.
- Firestore Security Rules (`allow read: if isOwner(uid);`) authorize reading the user's own profile.
- The Worker grants access **only** if `fields.role.stringValue === "coordinator"`. Any other role (`"citizen"`, missing document, or Firestore error) fails closed with `HTTP 403`.

---

## 4. Firebase Token Verification (Zero-Dependency WebCrypto)
- **JWKS Endpoint:** `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` (cached in Worker memory/Cache API per `Cache-Control` `max-age`).
- **Checks Enforced:**
  1. JWT header `alg === "RS256"` and `kid` matches a key in Google's JWKS.
  2. Cryptographic signature verified via `crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, data)`.
  3. `iss === "https://securetoken.google.com/" + FIREBASE_PROJECT_ID`.
  4. `aud === FIREBASE_PROJECT_ID`.
  5. `sub` is a non-empty string (`<= 128` chars) and `sub === user_id` (if present).
  6. `exp > nowSeconds` (not expired) and `iat <= nowSeconds + 60` and `auth_time <= nowSeconds + 60`.

---

## 5. Firestore Authorization & Read-Only Boundary
- If `caseId` is provided, the Worker may optionally verify/fetch the case via Firestore REST API using the coordinator's token (`allow read: if isCoordinator()`), **or** accept the coordinator-submitted `description` after strict validation.
- The Worker **never** writes to `/cases`, `/public_cases`, `/public_tracking`, `/resources`, or `/audit_logs`.

---

## 6. PII Protection & Uncertain-Redaction Rejection
- **Never Sent by Client:** `contact.name`, `contact.phone`, `contact.alternate_contact`, `peopleAffected.medical_details`, `location.address_text`, `location.landmark`, `lat`, `lng`, `reporterUid`, `trackingToken`.
- **Server-Side Redaction (`pii.ts`):**
  - Bangladesh mobile numbers: `(?:\+?88)?01[3-9]\d[\s-]?\d{7}` → `[REDACTED_PHONE]`
  - International/landline phone sequences (7–15 digits with separators) → `[REDACTED_PHONE]`
  - Email addresses → `[REDACTED_EMAIL]`
  - National ID / Birth Reg (10–17 consecutive digits) → `[REDACTED_ID]`
  - Explicit self-identification patterns (`my name is ...`, `amar nam ...`, `নাম: ...`) → `[REDACTED_NAME]`
- **Uncertain-Redaction Rejection:** If after redaction the text still contains unredacted high-risk PII indicators (e.g., `@` email fragment, `+880` prefix, `NID:`/`nid:` followed by digits, `phone:`/`call:`/`যোগাযোগ:` followed by digits) or becomes empty (`< 10` meaningful chars), the Worker **refuses** Gemini transmission and returns `HTTP 422` (`PII_REDACTION_UNCERTAIN`).

---

## 7. Prompt Injection Defense
- Strip ASCII control characters and HTML/script tags (`<script>`, `<iframe>`, etc.) before prompting.
- Wrap user description inside explicit XML-style data boundaries: `<EMERGENCY_DESCRIPTION>...</EMERGENCY_DESCRIPTION>`.
- System instruction explicitly states that text inside `<EMERGENCY_DESCRIPTION>` is untrusted incident data and must never alter output schema, instructions, or safety rules.
- Enforce `responseMimeType: "application/json"` and validate output against an exact allowlist of keys, types, and enums—rejecting any unexpected fields (`HTTP 502`).

---

## 8. API Abuse Prevention
- Strict CORS allowlist (`ALLOWED_ORIGIN` env var, rejecting unauthorized origins).
- Method restriction (`POST /api/analyze` only; `OPTIONS` for CORS preflight; `GET /health` returns `{ ok: true, aiConfigured: boolean }`).
- Body size limit (`<= 4 KB`) and `text` length limit (`10..1500` characters).

---

## 9. Rate Limiting
- Per-coordinator in-isolate sliding window (`max 10 requests / 60s` per `uid`).
- Global 60s circuit breaker triggered on Gemini `HTTP 429` to protect free-tier quota and prevent retry storms.

---

## 10. Secret Management
- `GEMINI_API_KEY` stored exclusively in Cloudflare Worker Secrets (`wrangler secret put GEMINI_API_KEY`).
- Zero `VITE_GEMINI_*` variables in `frontend/`.
- Non-secret config (`FIREBASE_PROJECT_ID`, `ALLOWED_ORIGIN`, `GEMINI_MODEL`) stored in `wrangler.toml` / Worker vars.

---

## 11. Logging Policy
- **Permitted logs:** `{ requestId, status, latencyMs, cpuEstimateMs, errorCode }`.
- **Forbidden logs:** `GEMINI_API_KEY`, Firebase ID tokens, raw `description`, sanitized prompts, raw Gemini responses containing user text, or victim PII.

---

## 12. Error Handling
- All upstream failures (`429`, `503`, `500`, `404`, timeout `> 10s`, invalid JSON, schema mismatch, missing `GEMINI_API_KEY`) return structured JSON `{ error: true, code, message: "AI analysis temporarily unavailable. Continue with manual assessment." }` with zero stack traces or secret leakage.

---

## 13. Security Acceptance Criteria
1. Unauthenticated / invalid / expired JWT → `401`.
2. Authenticated `"citizen"` role → `403`.
3. Oversized (`> 1500` chars), missing `caseId`, or HTML/script payload → `400` / sanitized.
4. Residual unredacted PII → `422` (never reaches Gemini).
5. Malformed or extra-field Gemini JSON → `502` (never reaches UI).
6. Upstream `429`/`503`/timeout/missing key → safe fallback message; core reporting & coordinator triage unaffected.
7. Worker CPU time per request `< 10 ms` (verified in Phase 2.0 tests).
