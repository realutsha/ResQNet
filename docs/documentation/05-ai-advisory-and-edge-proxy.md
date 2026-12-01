# 5. AI Advisory Layer, Edge Proxy & Safety Boundaries

## 5.1 Architectural Role & Policy Context

Originally, `AGENTS.md` and `docs/SPEC.md §15` prohibited live AI calls and specified only abstract `NotConfiguredProvider` seams (`backend/app/modules/ai_interfaces/base.py`). During Phases 1.1–2.5 (`ai-poc/` and `workers/analyze/`), the project added an **optional, strictly isolated, coordinator-triggered AI advisory layer** built to operate at **৳0** permanent cost while preserving 100% deterministic fallback.

**Non-Negotiable Safety Principles (`IMPLEMENTED`):**
1. **Zero AI on Citizen Path:** Citizens never trigger or wait on AI during `/report` or `/track`.
2. **Coordinator-Only & Advisory-Only:** Only verified coordinators (`users/{uid}.role === "coordinator"`) can invoke AI. Results render in an advisory panel and **never** automatically write `priority`, `status`, `verification`, or assignments to Firestore.
3. **Zero Secrets in Frontend:** `GEMINI_API_KEY` exists solely as a Cloudflare Worker secret (`wrangler secret put GEMINI_API_KEY`), never in `VITE_*` variables.
4. **Strict PII Exclusion:** Client omits `contact`, `medical_details`, and `address_text`; Worker redacts PII before calling Google's unpaid Gemini Free Tier (`gemini-3.5-flash-lite`) and rejects uncertain redactions (`HTTP 422`).

---

## 5.2 Cloudflare Worker Proxy (`workers/analyze/` — `IMPLEMENTED`, Deploy `IN PROGRESS`)

The standalone Worker exposes `GET /health`, `OPTIONS *`, and `POST /api/analyze` (`workers/analyze/src/index.ts`), executing an 8-stage security pipeline:

```mermaid
sequenceDiagram
    actor C as Verified Coordinator
    participant UI as AiAdvisoryPanel.tsx
    participant Svc as aiAdvisoryService.ts
    participant W as CF Worker (/api/analyze)
    participant Auth as Google JWKS + Firestore REST
    participant Gem as Gemini API (gemini-3.5-flash-lite)

    C->>UI: Click "Analyze with AI"
    UI->>Svc: analyzeCaseDescription(caseItem, user, isCoordinator)
    Note over Svc: Guards isCoordinator; omits contact,<br/>medical_details, address_text; 12s timeout
    Svc->>W: POST /api/analyze (Bearer Firebase ID Token)
    W->>Auth: Verify RS256 JWT via cached JWKS
    W->>Auth: GET /users/{uid} (with caller Bearer token)
    Auth-->>W: Confirm role == "coordinator" (else 403)
    W->>W: checkRateLimit(uid) [10/min/UID, 60s breaker]
    W->>W: sanitizeAndRedactDescription() [ASCII + Bangla digits]
    alt Residual PII detected or <10 non-PII chars
        W-->>Svc: 422 PII_REDACTION_UNCERTAIN / INSUFFICIENT_NON_PII_TEXT
    else Clean sanitized text
        W->>Gem: POST :generateContent (temp=0.1, JSON, 10s timeout)
        Gem-->>W: Raw JSON
        W->>W: validateAndBuildAdvisoryResponse() [No extra keys, no PII/coords]
        W-->>Svc: 200 AdvisoryAnalysisResponse (advisory: true)
        Svc-->>UI: Render advisory card (Human retains authority)
    end
```

### Worker Module Breakdown

| File | Responsibility | Key Safeguards |
| :--- | :--- | :--- |
| `src/index.ts` | Request router, CORS, 4 KB payload cap, error mapping | Maps upstream/schema/rate-limit errors to `SAFE_UNAVAILABLE_MESSAGE`. |
| `src/auth.ts` | RS256 JWT signature check via Google JWKS + WebCrypto; Firestore REST role check | Validates `alg == RS256`, `iss`, `aud`, `exp`, `iat`, `auth_time`, `sub`; verifies `/users/{uid}.role === "coordinator"`. |
| `src/pii.ts` | Input sanitization, prompt injection filtering, PII redaction | Normalizes Bangla digits (`০-৯` → `0-9`), strips HTML/`<script>`, filters injection phrases, redacts BD phones (`013–019`), 10–17 digit NIDs, emails, self-reported names/addresses; throws `422` on residual indicators. |
| `src/rateLimit.ts` | Per-coordinator sliding window + global circuit breaker | Max `10` requests/min/UID; opens global `60s` circuit breaker (`429`) if Gemini returns `429`. *(In-memory per Worker isolate.)* |
| `src/gemini.ts` | Upstream Gemini REST client | Wraps input in `<EMERGENCY_DESCRIPTION>` data delimiters; `temperature: 0.1`, `responseMimeType: "application/json"`, `10s` `AbortController` timeout. |
| `src/schema.ts` | Strict JSON response validator | Enforces exact 8 keys, valid enums, non-negative integer casualty count (`unknown` provenance prohibited if non-null), rejects output containing BD phones, emails, or Bangladesh coordinates (`20–27, 88–93`), injects mandatory advisory warning. |
| `wrangler.toml` | Worker environment config | `FIREBASE_PROJECT_ID = "resqnet-ce2e5"`, `GEMINI_MODEL = "gemini-3.5-flash-lite"`, `ALLOWED_ORIGIN = "http://localhost:5173"` *(must update before prod deploy)*. |

---

## 5.3 HTTP API Contracts & Authentication Specification (`workers/analyze/`)

### 1. CORS & Transport Rules
- **Allowed Methods:** `GET`, `POST`, `OPTIONS` (`OPTIONS` returns `204` with `Access-Control-Max-Age: 86400`).
- **Allowed Headers:** `Content-Type, Authorization`.
- **Origin Policy:** Compares request `Origin` against `env.ALLOWED_ORIGIN` (default `"http://localhost:5173"`); echoes `Origin` only if `ALLOWED_ORIGIN === "*"` or exact match, otherwise sets `Access-Control-Allow-Origin: <ALLOWED_ORIGIN>` and `Vary: Origin`.
- **Route Matching:** Any method/path other than `OPTIONS`, `GET /health`, or `POST /api/analyze` returns `404` `{ "error": true, "code": "NOT_FOUND", "message": "Endpoint not found." }`.

### 2. Health Check — `GET /health` (Unauthenticated)
- **Response (`200 OK`, `application/json`):**
  ```json
  {
    "ok": true,
    "service": "resqnet-ai-proxy",
    "aiConfigured": true,
    "model": "gemini-3.5-flash-lite"
  }
  ```

### 3. Authentication & Authorization (`POST /api/analyze`)
Every `POST /api/analyze` request must pass two live checks in `workers/analyze/src/auth.ts`:
1. **Firebase ID Token Verification (RS256 via WebCrypto):**
   - Requires `Authorization: Bearer <idToken>` header.
   - Fetches Google JWK keys from `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` (in-memory cache honoring `Cache-Control: max-age=...`, minimum 60s, default 3600s).
   - Verifies `header.alg === "RS256"`, `header.kid` present in JWKS, `RSASSA-PKCS1-v1_5` SHA-256 signature, `iss === "https://securetoken.google.com/<FIREBASE_PROJECT_ID>"`, `aud === <FIREBASE_PROJECT_ID>`, `exp > now`, `iat <= now + 60`, `auth_time <= now + 60` (if present), and non-empty `sub` (`<= 128` chars).
2. **Authoritative Firestore Coordinator Role Verification:**
   - Queries `https://firestore.googleapis.com/v1/projects/{projectId}/databases/(default)/documents/users/{uid}` forwarding the caller's `Authorization: Bearer <idToken>` header.
   - Requires HTTP `200`, `fields.role.stringValue === "coordinator"`, and (`!docUid || docUid === uid`).
   - *Emulator Note:* `auth.ts` targets Google's live JWKS and Firestore REST endpoints; it does not connect to local Auth/Firestore Emulators.

### 4. Request Contract — `POST /api/analyze`
- **Body Size Cap:** Raw request text must be `<= 4096` bytes (`400 PAYLOAD_TOO_LARGE`).
- **Request JSON (`AnalyzeRequestBody`):**
  ```json
  {
    "caseId": "case_abc123",
    "description": "Flood water rising fast near school road, 3 people stranded.",
    "languageHint": "en"
  }
  ```
  - `caseId` (`string`, required): Must match `/^[A-Za-z0-9_-]{3,64}$/`.
  - `description` (`string`, required): Normalized and stripped of HTML/control chars; must be `1..1500` chars before redaction and retain `>= 10` non-PII characters after redaction.
  - `languageHint` (`string`, optional): `"bn" | "en" | "banglish" | "mixed"`. *(Note: `aiAdvisoryService.ts` currently sends `{ caseId, description }` only.)*

### 5. Success Response Contract (`200 OK` — `AdvisoryAnalysisResponse`)
```json
{
  "advisory": true,
  "model": "gemini-3.5-flash-lite",
  "suggested_category": "flood",
  "category_provenance": "stated",
  "suggested_taxonomy": {
    "resqnet_category": "flood",
    "urgency_recommendation": "HIGH",
    "urgency_provenance": "inferred"
  },
  "extracted_casualty_count": {
    "value": 3,
    "provenance": "stated"
  },
  "incident_summary": "Flood water rising near school road with 3 people stranded.",
  "missing_information": ["Exact district and upazila"],
  "uncertainty_indicators": [],
  "safety_warnings": [
    "Advisory only. Human coordinator must verify before priority or dispatch."
  ]
}
```
- **Allowed Enums:**
  - `suggested_category` / `resqnet_category`: `"flood" | "cyclone" | "storm" | "landslide" | "fire" | "building_collapse" | "medical" | "other" | "UNKNOWN"`
  - `urgency_recommendation`: `"LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNKNOWN"`
  - `category_provenance` / `urgency_provenance` / `extracted_casualty_count.provenance`: `"stated" | "inferred" | "unknown"`
- **Schema Rules:** `extracted_casualty_count.value` must be `null` or a non-negative integer, and if non-null its `provenance` cannot be `"unknown"`. All output strings are rejected (`502 AI_SCHEMA_INVALID`) if they contain Bangladesh phone numbers, email addresses, or coordinate pairs (`20–27, 88–93`).

### 6. Complete Error Contract (`ProxyErrorResponse`)
All non-2xx responses return `{ "error": true, "code": "<ERROR_CODE>", "message": "<MESSAGE>" }`:

| HTTP Status | Error `code` Values | Trigger Condition |
| :---: | :--- | :--- |
| **`400`** | `PAYLOAD_TOO_LARGE`, `INVALID_JSON`, `INVALID_CASE_ID`, `INVALID_INPUT`, `EMPTY_DESCRIPTION`, `INPUT_TOO_LARGE`, `INPUT_ERROR` | Body `> 4096` bytes, malformed JSON, invalid `caseId`, missing/empty description, or `> 1500` chars. |
| **`401`** | `AUTH_MISSING`, `AUTH_INVALID_FORMAT`, `AUTH_DECODE_FAILED`, `AUTH_INVALID_ALG`, `AUTH_UNKNOWN_KID`, `AUTH_INVALID_SIGNATURE`, `AUTH_INVALID_ISS`, `AUTH_INVALID_AUD`, `AUTH_EXPIRED`, `AUTH_INVALID_IAT`, `AUTH_INVALID_AUTH_TIME`, `AUTH_INVALID_SUB`, `AUTH_REVOKED`, `AUTH_ERROR` | Missing/malformed Bearer token, invalid RS256 signature, expired/invalid claims, or Firestore `401` revoked session. |
| **`403`** | `ROLE_UNVERIFIED`, `FORBIDDEN_NOT_COORDINATOR` | Firestore `/users/{uid}` lookup non-OK (non-401) or `role !== "coordinator"`. |
| **`404`** | `NOT_FOUND` | Unknown path or HTTP method. |
| **`422`** | `PII_REDACTION_UNCERTAIN`, `INSUFFICIENT_NON_PII_TEXT` | Residual `@`, `+880`, or `phone:`/`ফোন:` patterns remain after redaction, or `< 10` non-PII chars left. |
| **`429`** | `COORDINATOR_RATE_LIMIT`, `CIRCUIT_OPEN`, `GEMINI_RATE_LIMIT` | `> 10` req/min for `uid`, active `60s` global breaker, or upstream Gemini `429` (trips breaker). Returns `SAFE_UNAVAILABLE_MESSAGE`. |
| **`502`** | `GEMINI_EMPTY_RESPONSE`, `AI_SCHEMA_INVALID` | Upstream returned empty candidate text or violated strict 8-key schema / leaked PII/coords. Returns `SAFE_UNAVAILABLE_MESSAGE`. |
| **`503`** | `AI_NOT_CONFIGURED`, `GEMINI_MODEL_UNAVAILABLE`, `GEMINI_UPSTREAM_ERROR`, `GEMINI_NETWORK_ERROR`, `AI_UNAVAILABLE` | Missing `GEMINI_API_KEY`, upstream `404` model error, upstream HTTP failure, or network error. Returns `SAFE_UNAVAILABLE_MESSAGE`. |
| **`504`** | `GEMINI_TIMEOUT` | Upstream Gemini call exceeded `10,000 ms` `AbortController` timeout. Returns `SAFE_UNAVAILABLE_MESSAGE`. |

> [!NOTE]
> **In-Isolate Rate-Limit Scope:** `rateLimit.ts` stores `userTimestamps` and `circuitOpenUntilMs` in Worker isolate memory (no Durable Objects or KV). It enforces limits cleanly within a warm edge isolate and passes surge tests (`workerProxy.test.ts`), but state resets on isolate cold-starts or across separate Cloudflare edge PoPs.

---

## 5.4 Frontend Integration (`aiAdvisoryService.ts` & `AiAdvisoryPanel.tsx` — `IMPLEMENTED`)

- **Activation:** Controlled by `VITE_AI_PROXY_URL`. If unset/blank or `description.trim().length < 10`, `aiAdvisoryService.analyzeCaseDescription()` rejects immediately with `AI_UNAVAILABLE_MESSAGE` (`"AI analysis temporarily unavailable. Continue with manual assessment."`) without making any network request.
- **Error Handling & Timeout:** Uses a `12,000 ms` `AbortController` timeout. Any non-2xx HTTP error, invalid JSON shape, or network error maps uniformly to `AI_UNAVAILABLE_MESSAGE` in the UI warning banner (`role="status"`).
- **Component Visibility:** `AiAdvisoryPanel` returns `null` if `!isCoordinator || !user`, ensuring citizens and unauthenticated visitors never see or trigger AI controls.
- **UI Locations:** Rendered inside the triage modal in `ReportsPage.tsx` and on urgent case cards in `CoordinatorDashboardPage.tsx`.
- **Kill-Switch:** Removing `VITE_AI_PROXY_URL` or deleting `GEMINI_API_KEY` from Cloudflare immediately disables the AI layer with zero disruption to core ResQNet operations.

---

## 5.5 Offline AI Evaluation Harness (`ai-poc/`) & Legacy Seams

| Artifact | Status | Purpose |
| :--- | :--- | :--- |
| `ai-poc/test_resqnet_ai.py` | **`IMPLEMENTED`** (R&D) | Phase 1.1 local Ollama POC script (rejected for production due to host RAM < 2.00 GB). |
| `ai-poc/gemini_poc.py` | **`IMPLEMENTED`** (R&D) | Phase 1.2 zero-dependency Gemini POC testing Bangla, Banglish, English, and incomplete reports. |
| `ai-poc/phase1_3_eval.py`, `phase1_4_eval.py` | **`IMPLEMENTED`** (R&D) | Synthetic accuracy/safety benchmark runners against `dataset_phase1_3.json` and `dataset_phase1_4.json`. |
| `ai-poc/PHASE1_4..PHASE2_5_*.md` | **`IMPLEMENTED`** (Docs) | Architectural blueprints, security design, test reports, and launch readiness reports (`CONDITIONAL GO`). |
| `backend/app/modules/ai_interfaces/base.py` | **`NOT IMPLEMENTED`** (Legacy Seam) | Python ABC stubs (`EmergencyExtractionService`, `PriorityRecommendationService`, `DuplicateDetectionService`, `ResourceRecommendationService`, `EmergencyVerificationService`) raising `AINotConfiguredError`. Retired with `backend/`. |
