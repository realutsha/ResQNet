# ResQNet — Cloudflare AI Worker Readiness & Deployment Preparation Report (Task 3)

**Assessment Date:** November 30, 2026  
**Target Worker Service:** `resqnet-ai-proxy` (`workers/analyze/`)  
**Target AI Model:** `gemini-3.5-flash-lite` (Google Gemini API Free Tier)  
**Target Firebase Project:** `resqnet-ce2e5`  
**Budget Constraint:** **৳0** Permanent Free-Tier Operation  
**Deployment Status:** **NOT DEPLOYED** *(Strict Approval Gate honored; zero live Cloudflare/Gemini mutations or deployments executed)*  
**Final Verdict:** **`CONDITIONAL PASS`** *(Local TypeScript, security, PII redaction, schema validation, rate-limiter, circuit-breaker, and UI fallback tests 24/24 PASS; production deployment remains gated on `wrangler` installation & authentication, updating `ALLOWED_ORIGIN` in `wrangler.toml`, provisioning `GEMINI_API_KEY` secret, running live `resqnet-ce2e5` Gemini E2E verification, and resolving the root Firebase Emulator port-4400 blocker outside the sandbox.)*

---

## 1. Existing Implementation Audit

Inspection of `workers/analyze/`, `frontend/src/shared/services/aiAdvisoryService.ts`, `frontend/src/components/AiAdvisoryPanel.tsx`, `ai-poc/` Phase 1.1–2.5 reports, and [`ai-poc/FIREBASE_PRODUCTION_VERIFICATION_REPORT.md`](file:///e:/ResQqnet/ai-poc/FIREBASE_PRODUCTION_VERIFICATION_REPORT.md) confirms the following intact components:

| Component | Path | Size / Lines | Verified Role & State |
| :--- | :--- | :---: | :--- |
| **Worker Entrypoint** | `workers/analyze/src/index.ts` | 173 lines | `GET /health`, `OPTIONS *`, `POST /api/analyze`, CORS, 4 KB body limit, structured error mapping. |
| **Auth & RBAC** | `workers/analyze/src/auth.ts` | 225 lines | Zero-dependency WebCrypto RS256 JWKS verification + Firestore REST `/users/{uid}` coordinator lookup. |
| **PII & Injection Filter** | `workers/analyze/src/pii.ts` | 131 lines | Bangla digit (`০-৯`) normalization, HTML/`<script>` strip, prompt-injection neutralization, PII redaction, `422` refusal. |
| **Gemini REST Client** | `workers/analyze/src/gemini.ts` | 116 lines | Calls `v1beta/models/{model}:generateContent` with `x-goog-api-key`, `temperature: 0.1`, JSON MIME mode, `10s` `AbortController`. |
| **Response Schema Guard** | `workers/analyze/src/schema.ts` | 183 lines | Strict 8-key allowlist, enum validation, casualty provenance check, output PII/coordinate rejection, mandatory advisory warning. |
| **Rate Limiter & Breaker** | `workers/analyze/src/rateLimit.ts` | 40 lines | In-isolate `10 req/min/UID` sliding window + `60s` global circuit breaker on upstream `429`. |
| **Domain Types** | `workers/analyze/src/types.ts` | 67 lines | Strict TypeScript contracts (`WorkerEnv`, `AnalyzeRequestBody`, `AdvisoryAnalysisResponse`, `ProxyErrorResponse`). |
| **Worker Config** | `workers/analyze/wrangler.toml` | 11 lines | `name = "resqnet-ai-proxy"`, `compatibility_date = "2024-11-01"`, `[vars]` (`resqnet-ce2e5`, `gemini-3.5-flash-lite`, `http://localhost:5173`). |
| **Worker TS Config** | `workers/analyze/tsconfig.json` | 14 lines | `ES2022`, `ESNext`, `Bundler`, `strict: true`, `noImplicitAny: true`, `WebWorker` lib. |
| **Frontend Client & UI** | `aiAdvisoryService.ts`, `AiAdvisoryPanel.tsx` | 146 / 185 lines | Coordinator-only UI (`ReportsPage.tsx`, `CoordinatorDashboardPage.tsx`), strips PII, `12s` timeout, safe unavailable fallback. |
| **Test Expansion (This Task)** | `frontend/tests/workerProxy.test.ts` | 644 lines (`20` tests) | Added 1 comprehensive test covering `/health`, `OPTIONS`, `404`, invalid signature/audience, Firestore `404` (`403`), malformed/`>4KB` JSON (`400`), Gemini `404` (`503`), and `60s` `429` circuit breaker (`CIRCUIT_OPEN`). |

---

## 2. Architecture Verification

All 9 required architectural invariants were verified directly in source code:

1. **Cloudflare Workers Runtime Compatibility:** Zero Node.js built-ins (`fs`, `crypto` node module, `Buffer`, `process`) are imported anywhere in `workers/analyze/src/`. Uses standard Web Fetch API, `URL`, `TextEncoder`/`TextDecoder`, `AbortController`, and `crypto.subtle` WebCrypto API. Compiles cleanly under `lib: ["ES2022", "WebWorker"]`.
2. **Gemini Model:** `gemini-3.5-flash-lite` configured in `wrangler.toml` and `index.ts` fallback (`GEMINI_MODEL`).
3. **Firebase RS256 / JWKS Verification:** `auth.ts` fetches Google's public JWK set from `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` (cached per `Cache-Control` `max-age`, floor `60s`, default `3600s`), imports RSA `SHA-256` key, and verifies `RSASSA-PKCS1-v1_5` signature plus `alg === "RS256"`, `kid`, `iss`, `aud`, `exp`, `iat`, `auth_time`, and `sub`.
4. **Firestore Coordinator-Role Verification:** `verifyCoordinatorRole()` queries `https://firestore.googleapis.com/v1/projects/{projectId}/databases/(default)/documents/users/{uid}` using the caller's verified Firebase ID token and requires `fields.role.stringValue === "coordinator"` and matching `uid`.
5. **Coordinator-Only `POST /api/analyze`:** Frontend `<AiAdvisoryPanel />` returns `null` when `!isCoordinator || !user`; `aiAdvisoryService.ts` rejects non-coordinators before network; Worker enforces `401`/`403` server-side.
6. **Strict JSON Response Schema:** `schema.ts` validates exact 8 keys (`suggested_category`, `category_provenance`, `suggested_taxonomy`, `extracted_casualty_count`, `incident_summary`, `missing_information`, `uncertainty_indicators`, `safety_warnings`), injects `advisory: true`, and rejects invented Bangladesh coordinates (`20–27, 88–93`) or phone/email leaks (`502`).
7. **PII Stripping Before AI Processing:** Frontend transmits only `{ caseId, description }` (omitting `contact`, `medical_details`, `address_text`). Worker strips HTML/scripts, normalizes Bangla digits (`০-৯` → `0-9`), redacts BD phones, NIDs, emails, and self-reported names/addresses, and returns `422` on uncertain residual PII.
8. **Advisory-Only Boundary:** Neither `workers/analyze/` nor `aiAdvisoryService.ts` nor `AiAdvisoryPanel.tsx` writes to Firestore or modifies `priority`, `status`, `verification`, or dispatch assignments.
9. **Zero Frontend Key Exposure:** `GEMINI_API_KEY` is referenced only in `workers/analyze/src/index.ts` (`env.GEMINI_API_KEY`) and `gemini.ts`; zero `VITE_GEMINI_*` references exist in `frontend/`.

---

## 3. Authentication & Authorization Tests (`workerProxy.test.ts` — Verified Locally)

All auth/authz scenarios below executed via real WebCrypto 2048-bit RSA-256 signing against mocked Google JWKS and mocked Firestore REST `fetch` in `frontend/tests/workerProxy.test.ts`:

| Test Case | Expected Status / Code | Observed Result |
| :--- | :---: | :---: |
| Missing `Authorization` header | `401 AUTH_MISSING` | **PASS** |
| Invalid JWT structure (`Bearer invalid.token`) | `401 AUTH_INVALID_FORMAT` | **PASS** |
| Tampered JWT signature | `401 AUTH_INVALID_SIGNATURE` | **PASS** |
| Wrong `aud` project ID | `401 AUTH_INVALID_AUD` | **PASS** |
| Expired token (`exp <= now`) | `401 AUTH_EXPIRED` | **PASS** |
| Future `auth_time` claim (`> now + 60`) | `401 AUTH_INVALID_AUTH_TIME` | **PASS** |
| Revoked session (Firestore REST returns `401`) | `401 AUTH_REVOKED` | **PASS** |
| Missing `/users/{uid}` doc (Firestore REST returns `404`) | `403 ROLE_UNVERIFIED` | **PASS** |
| Authenticated `citizen` attempting `POST /api/analyze` | `403 FORBIDDEN_NOT_COORDINATOR` | **PASS** |
| Valid `coordinator` token & `/users/{uid}` doc | `200 OK` (`advisory: true`) | **PASS** |
| Unauthenticated `GET /health` | `200 OK` (`ok: true`) | **PASS** |
| `OPTIONS /api/analyze` CORS preflight (`http://localhost:5173`) | `204` + `Access-Control-Allow-Origin` | **PASS** |
| Unknown route (`GET /unknown`) | `404 NOT_FOUND` | **PASS** |

---

## 4. PII Protection & Input Security Audit (`pii.ts` + `aiAdvisoryService.ts`)

| Security Control | Verified Behavior (Local Tests) | Residual Risk / Caveat |
| :--- | :--- | :--- |
| **Frontend PII Omission** | `aiAdvisoryIntegration.test.tsx` confirms `contact`, `medical_details`, and `address_text` are absent from `fetch` body. | Coordinator UI sends `caseItem.originalMessage` verbatim to the Worker. |
| **Bangla Digit Normalization (`০-৯`)** | Normalizes `\u09E6-\u09EF` to ASCII `0-9` before regex matching, catching `০১৭১২৩৪৫৬৭৮` and `১২৩৪৫৬৭৮৯০১২৩`. | Covered in `workerProxy.test.ts`. |
| **Regex Scrubbing** | Redacts BD mobiles (`013–019` with optional `+88`/`88`), 10–17 digit NIDs, 8–15 digit phone patterns, emails, English/Bangla self-reported names (`রোগীর নাম:`, `পিতার নাম:`, `my name is`), and addresses (`ঠিকানা:`, `address:`, `house #`). | Arbitrary unlabelled personal names in free-form Bangla/Banglish prose cannot be 100% caught by regex alone; hence unpaid Gemini usage remains strictly coordinator-only and advisory-only. |
| **Uncertain Redaction Refusal (`422`)** | Residual `@`, `+880`, `phone:`/`ফোন:` + alphanumeric tokens, or `< 10` non-PII chars left return `422` (`PII_REDACTION_UNCERTAIN` / `INSUFFICIENT_NON_PII_TEXT`). | Verified in `workerProxy.test.ts`. |
| **Body & Length Caps (`400`)** | Raw JSON `> 4096` bytes (`PAYLOAD_TOO_LARGE`), invalid JSON (`INVALID_JSON`), invalid `caseId` (`INVALID_CASE_ID`), and `description > 1500` chars (`INPUT_TOO_LARGE`) all return `400`. | Verified in `workerProxy.test.ts`. |
| **Prompt Injection Defense** | Strips `<script>`/HTML/control chars, replaces injection directives with `[FILTERED_DIRECTIVE]`, wraps data in `<EMERGENCY_DESCRIPTION>`, enforces strict output schema. | Verified in `workerProxy.test.ts`. |

---

## 5. AI Integration & Schema Validation Results

- **Mocked Integration (`tests/workerProxy.test.ts` — 20 tests, `161 ms` standalone / `371 ms` full suite; `tests/aiAdvisoryIntegration.test.tsx` — 4 tests, `72 ms` standalone / `165 ms` full suite):**
  - Valid Gemini JSON in Bangla, Banglish, English, and Mixed text → `200` `AdvisoryAnalysisResponse` with `advisory: true`.
  - Malformed JSON from Gemini → `502 AI_SCHEMA_INVALID`.
  - Unexpected extra fields (`autoDispatch: true`) → `502 AI_SCHEMA_INVALID`.
  - Hallucinated Bangladesh coordinates (`23.8103, 90.4125`) or phone (`01712345678`) in AI output → `502 AI_SCHEMA_INVALID`.
- **Live Gemini API Integration (`generativelanguage.googleapis.com`):** **NOT EXECUTED** in this task (per strict policy against live secret upload/external calls without approval). Prior Phase 1.2–1.4 offline evaluation reports in `ai-poc/` documented R&D `gemini_poc.py` runs, not live Cloudflare Worker production traffic.

---

## 6. Failure, Rate-Limit & Fallback Testing

| Failure Scenario | Worker HTTP Response | Frontend Behavior (`AiAdvisoryPanel.tsx`) | Verified |
| :--- | :---: | :--- | :---: |
| `VITE_AI_PROXY_URL` unset or blank | No network call | Displays `"AI analysis temporarily unavailable. Continue with manual assessment."` | **PASS** (`aiAdvisoryIntegration.test.tsx`) |
| `GEMINI_API_KEY` missing/empty | `503 AI_NOT_CONFIGURED` | Displays `AI_UNAVAILABLE_MESSAGE`; core reporting unaffected | **PASS** (`workerProxy.test.ts`) |
| Upstream Gemini `404` (model unavailable) | `503 GEMINI_MODEL_UNAVAILABLE` | Displays `AI_UNAVAILABLE_MESSAGE` | **PASS** (`workerProxy.test.ts`) |
| Upstream Gemini `503` / network error | `503` (`GEMINI_UPSTREAM_ERROR` / `GEMINI_NETWORK_ERROR`) | Displays `AI_UNAVAILABLE_MESSAGE` | **PASS** (`workerProxy.test.ts`) |
| Upstream Gemini `10s` `AbortError` timeout | `504 GEMINI_TIMEOUT` | Displays `AI_UNAVAILABLE_MESSAGE` | **PASS** (`workerProxy.test.ts`) |
| Upstream Gemini `429` quota exhaustion | `429 GEMINI_RATE_LIMIT` + opens `60s` breaker | Subsequent call returns `429 CIRCUIT_OPEN` without calling Gemini | **PASS** (`workerProxy.test.ts`) |
| Single coordinator surge (`100` concurrent reqs) | `10` allowed (`200`), `90` shed (`429 COORDINATOR_RATE_LIMIT`) | Clean load shedding | **PASS** (`workerProxy.test.ts`) |
| Core Emergency Intake (`/report`, `/track`, `/map`, `/resources`) | Zero dependency on Worker | Operates 100% deterministically when AI fails | **PASS** (`connectedPages.test.tsx`, `caseService.test.ts`) |

---

## 7. Free-Tier Compatibility (৳0 Budget)

| Layer | Free-Tier Limits | Compatibility Assessment |
| :--- | :--- | :--- |
| **Cloudflare Workers Free (`$0` / `৳0`)** | `100,000` requests/day, `10 ms` CPU time/invocation, `128 MB` isolate memory, `50` subrequests/req; commercial/NGO use permitted. | **Compatible.** Observed 10 concurrent mocked RS256 + PII + schema requests completed well under `10 ms/req`. *Caveat:* `rateLimit.ts` uses in-isolate `Map` state (no Durable Objects/KV), so rate limits and circuit breaker state reset on cold starts or across edge PoPs. |
| **Google Gemini API Free Tier (`$0` / `৳0`)** | `gemini-3.5-flash-lite` unpaid tier (subject to Google AI Studio RPM/RPD caps; no contractual SLA). | **Conditional.** Protected by `10 req/min/coordinator` cap, `1,500`-char input limit, `60s` `429` circuit breaker, and strict PII redaction/omission (due to unpaid data-handling terms). |
| **Firebase Spark (`$0` / `৳0`)** | Firestore `50K` reads/day, `20K` writes/day; Auth Google Sign-In free. | **Compatible.** Worker performs at most 1 Firestore REST `GET /users/{uid}` read per coordinator AI click and **0** Firestore writes. |

---

## 8. Deployment Readiness Inspection

- **Cloudflare CLI (`wrangler`) Status:** **Not installed** (`where.exe wrangler` returned not found; `workers/analyze/package.json` and `workers/analyze/node_modules/` do not exist; `wrangler` is not in `frontend/package.json`). Cloudflare account authentication has **not** been performed.
- **`workers/analyze/wrangler.toml` Audit:**
  - `name = "resqnet-ai-proxy"`, `main = "src/index.ts"`, `compatibility_date = "2024-11-01"` — valid Wrangler v3/v4 TypeScript entrypoint config.
  - `FIREBASE_PROJECT_ID = "resqnet-ce2e5"` and `GEMINI_MODEL = "gemini-3.5-flash-lite"` — production-aligned.
  - **`ALLOWED_ORIGIN = "http://localhost:5173"`** — **Dev value still active.** Must be updated to the exact deployed frontend origin (e.g., `https://resqnet-ce2e5.web.app`) before production deployment, because `corsHeaders()` in `index.ts` checks exact string equality (`origin === allowedOrigin`) and does not parse comma-separated origins.
- **Required Production Environment Variables & Secrets:**
  - **Worker `[vars]`:** `FIREBASE_PROJECT_ID`, `GEMINI_MODEL`, `ALLOWED_ORIGIN` (updated to deployed SPA URL).
  - **Worker Secret (Cloudflare only):** `GEMINI_API_KEY` (via `wrangler secret put GEMINI_API_KEY`; never committed).
  - **Frontend Build Var:** `VITE_AI_PROXY_URL=https://resqnet-ai-proxy.<subdomain>.workers.dev` (plus `VITE_FIREBASE_*` for `resqnet-ce2e5` and `VITE_USE_FIREBASE_EMULATORS=false`).

### Verified Local Quality Gates (November 30, 2026)
- `.\frontend\node_modules\.bin\tsc.cmd -p workers\analyze\tsconfig.json --noEmit`: **PASS** (`0` errors)
- `cd frontend && npm.cmd run typecheck`: **PASS** (`0` errors)
- `cd frontend && npm.cmd run lint`: **PASS** (`0` errors, `0` warnings)
- `cd frontend && npm.cmd run design-lint`: **PASS** (`0` violations)
- `cd frontend && node scripts/verify-mvp.mjs`: **PASS** (`162/162` assertions)
- `cd frontend && .\node_modules\.bin\vitest.cmd run tests/workerProxy.test.ts tests/aiAdvisoryIntegration.test.tsx`: **PASS** (`2` files, `24/24` tests in `3.43s`)
- `cd frontend && npm.cmd test`: **PASS** (`14` files, `185/185` tests in `11.57s`; `rules.test.ts` ran in static fallback mode)

### Root Firebase Emulator Verification Check
- Executed from `E:\ResQqnet` in Task 2: `firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"` **DID NOT PASS** inside the restricted sandbox (`Exit code 1`: `TIMEOUT: Port 4400 on 127.0.0.1 was not active within 60000ms`), and `rules.test.ts` Scenarios 31–60 remain static string checks rather than live emulator evaluations.

---

## 9. Exact Deployment Commands (For Owner Execution After Approval)

> **STOP GATE:** Do **not** execute these commands until explicit deployment authorization is granted, `resqnet-ce2e5` Firebase Auth/Firestore is verified, and `ALLOWED_ORIGIN` in `workers/analyze/wrangler.toml` is updated to the production frontend origin.

```powershell
# 1. Verify live Firestore Emulator rules outside restricted sandbox (repo root)
firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"

# 2. Authenticate Wrangler interactively & verify account
cd e:\ResQqnet\workers\analyze
npx.cmd wrangler login
npx.cmd wrangler whoami

# 3. Update ALLOWED_ORIGIN in workers/analyze/wrangler.toml to deployed SPA URL
#    (e.g., ALLOWED_ORIGIN = "https://resqnet-ce2e5.web.app")

# 4. Dry-run bundle check (optional, zero remote side effects)
npx.cmd wrangler deploy --dry-run

# 5. Deploy Cloudflare Worker & upload server-only Gemini API key secret
npx.cmd wrangler deploy
npx.cmd wrangler secret put GEMINI_API_KEY

# 6. Verify Worker health endpoint (replace with deployed *.workers.dev URL)
curl https://resqnet-ai-proxy.<your-subdomain>.workers.dev/health
# Expected: {"ok":true,"service":"resqnet-ai-proxy","aiConfigured":true,"model":"gemini-3.5-flash-lite"}

# 7. Rebuild & deploy frontend with VITE_AI_PROXY_URL and live resqnet-ce2e5 VITE_FIREBASE_* vars
cd e:\ResQqnet\frontend
npm.cmd run build
cd e:\ResQqnet
firebase.cmd deploy --only hosting --project resqnet-ce2e5
```

---

## 10. Remaining Blockers

1. **Approval Gate Active (Intentional):** No Cloudflare authentication, secret upload, or Worker deployment executed.
2. **Wrangler CLI Not Installed / Unauthenticated:** `wrangler` is absent on host; `wrangler login` is required before deploy.
3. **`ALLOWED_ORIGIN` Still Set to Dev Localhost:** `workers/analyze/wrangler.toml` sets `ALLOWED_ORIGIN = "http://localhost:5173"` and `corsHeaders()` only supports a single exact origin string.
4. **Root Firebase Emulator Verification Blocked in Sandbox:** `firebase.cmd emulators:exec` timed out on port `4400` in the sandbox; must be verified on an unrestricted host/CI runner with sufficient free RAM (`0.24 GB` free at inspection time).
5. **No Live End-to-End Gemini / Firestore REST Smoke Test Yet:** Upstream `gemini-3.5-flash-lite` latency, quota behavior, and live Firebase ID token -> Worker -> Firestore REST `resqnet-ce2e5` flow remain unverified until controlled staging deployment.

---

## 11. Final Verdict: **`CONDITIONAL PASS`**

The Cloudflare AI Worker (`workers/analyze/`) is **code-complete, strictly typed, security-tested (`20/20` Worker proxy tests + `4/4` frontend integration tests), free-tier compatible (`৳0`), and cleanly decoupled from core emergency operations**. Readiness for live production deployment is **CONDITIONAL** upon: (1) executing the root Firebase Emulator rules suite outside the sandbox, (2) updating `ALLOWED_ORIGIN` in `workers/analyze/wrangler.toml` to the production SPA origin, (3) installing/authenticating `wrangler` and uploading `GEMINI_API_KEY` as a Cloudflare secret under explicit owner approval, and (4) running a post-deploy smoke test against `GET /health` and `POST /api/analyze`.
