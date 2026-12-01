# 7. Onboarding, Firebase/Emulator Setup, Testing, Free-Tier Limits & Deployment

## 7.1 Developer Onboarding & Local Environment Setup

### Prerequisites
- **Node.js & npm:** Node.js `v20.x+` (verified on host with `v24.21.0`).
- **Java 21 JRE:** Required only for running the local Firebase Firestore Emulator (`openjdk 21.0.13.1` Temurin verified on host).
- **Firebase CLI:** `firebase-tools` (`^13.12.0` in `frontend/devDependencies`, or global `firebase.cmd` `15.37.0` verified on host).
- **Python 3.12+ (Optional):** Required only for the standalone `ai-poc/` evaluation scripts (not needed for frontend or Cloudflare Worker builds).

> [!IMPORTANT]
> **Windows PowerShell ExecutionPolicy Note:** On Windows systems where PowerShell script execution (`*.ps1`) is restricted (`UnauthorizedAccess` on `npm.ps1` or `firebase.ps1`), invoke `npm.cmd`, `npx.cmd`, and `firebase.cmd` explicitly (or run inside Command Prompt).

### Repository Layout

| Directory / File | Role | Notes |
| :--- | :--- | :--- |
| `frontend/` | Active React 18 + TypeScript + Vite SPA | Contains `src/`, `tests/` (14 Vitest suites), `scripts/design-lint.mjs`, `scripts/verify-mvp.mjs`, `vercel.json`. |
| `workers/analyze/` | Optional Cloudflare Worker AI Proxy | Pure TypeScript (`src/*.ts`, `tsconfig.json`, `wrangler.toml`); shares `frontend/` `tsc` & Vitest (`frontend/tests/workerProxy.test.ts`). No separate `package.json`. |
| `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json` | Root Firebase configuration | Emulator ports, Hosting (`frontend/dist`), 373-line security rules, 8 composite indexes. |
| `ai-poc/` | Offline AI R&D & evaluation scripts | Python scripts + Phase 1.4–2.5 evaluation reports (outside runtime bundle). |
| `backend/`, `docker/`, `docker-compose.dev.yml` | Retired legacy FastAPI/PostGIS scaffold | Superseded by Firebase Spark; retained only until Phase 0 cleanup. |

### First-Time Local Setup
```powershell
# 1. Install frontend dependencies (from repo root)
cd frontend
npm.cmd install

# 2. (Optional) Copy frontend env template for explicit emulator/live configuration
Copy-Item .env.example .env

# 3. Start Vite dev server (binds 127.0.0.1:5173 per vite.config.ts)
npm.cmd run dev
```

**How Local Dev Resolves Firebase Without `.env`:**
In Vite dev mode (`import.meta.env.DEV === true`), `frontend/src/shared/api/firebase.ts` supplies safe `demo-*` fallbacks (`demo-api-key`, `demo-resqnet.firebaseapp.com`, `demo-resqnet`) so the UI boots immediately. To persist data locally rather than hitting a live project, start the Firebase Emulator Suite and set `VITE_USE_FIREBASE_EMULATORS=true` in `frontend/.env`.

---

## 7.2 Firebase Setup & Configuration Reference

### Project Identifier Alignment (`.firebaserc` vs. `wrangler.toml`)
- `.firebaserc` currently sets `"default": "demo-resqnet"` (safe for local emulators).
- `workers/analyze/wrangler.toml` targets `FIREBASE_PROJECT_ID = "resqnet-ce2e5"`.
- Always pass `--project <project-id>` explicitly on `firebase.cmd deploy` commands (or update `.firebaserc`) so rules/indexes/hosting target the intended Firebase project.

### Complete Environment Variables Reference

#### Frontend (`frontend/.env` / Hosting Build Environment)

| Variable | Required in Prod | Default in Dev (`firebase.ts` / `.env.example`) | Purpose & Guard Behavior |
| :--- | :---: | :--- | :--- |
| `VITE_FIREBASE_API_KEY` | **Yes** | `"demo-api-key"` | Firebase Web App public API key. Missing in prod halts at `<FirebaseConfigError />`. |
| `VITE_FIREBASE_AUTH_DOMAIN` | **Yes** | `"demo-resqnet.firebaseapp.com"` | Firebase Auth domain. Missing in prod halts at `<FirebaseConfigError />`. |
| `VITE_FIREBASE_PROJECT_ID` | **Yes** | `"demo-resqnet"` | Firebase project ID. Must start with `demo-` if emulators are enabled. |
| `VITE_FIREBASE_STORAGE_BUCKET` | Recommended | `"demo-resqnet.appspot.com"` | Firebase project metadata identifier (Cloud Storage itself is unused). |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Recommended | `"1234567890"` | Firebase Web App sender ID. |
| `VITE_FIREBASE_APP_ID` | Recommended | `"1:1234567890:web:..."` | Firebase Web App ID. |
| `VITE_USE_FIREBASE_EMULATORS` | Must be `"false"` | `"true"` (`.env.example`) / unset | Checked by `validateEmulatorConnection()`; strictly blocked if `import.meta.env.PROD === true`. |
| `VITE_FIREBASE_AUTH_EMULATOR_HOST` | Unused in prod | `"http://localhost:9099"` | Auth emulator URL read by `firebase.ts:269`. |
| `VITE_FIREBASE_FIRESTORE_EMULATOR_HOST` | Unused in prod | `"localhost"` | Firestore emulator host read by `firebase.ts:272`. |
| `VITE_FIREBASE_FIRESTORE_EMULATOR_PORT` | Unused in prod | `"8080"` | Firestore emulator port read by `firebase.ts:275`. |
| `VITE_MAP_TILE_URL` | Recommended | OSM URL | Configurable OpenStreetMap-compatible tile template. |
| `VITE_AI_PROXY_URL` | Optional | Unset (AI disabled) | URL of deployed Cloudflare Worker (`workers/analyze`). **Never** set `VITE_GEMINI_API_KEY`. |

#### Cloudflare Worker (`workers/analyze/wrangler.toml` + Secrets)

| Variable / Secret | Storage | Purpose |
| :--- | :--- | :--- |
| `FIREBASE_PROJECT_ID` | `wrangler.toml` `[vars]` | Target Firebase project (`resqnet-ce2e5`) for JWT `iss`/`aud` and Firestore REST `/users/{uid}` lookup. |
| `GEMINI_MODEL` | `wrangler.toml` `[vars]` | Configured free-tier model (`gemini-3.5-flash-lite`). |
| `ALLOWED_ORIGIN` | `wrangler.toml` `[vars]` | Strict CORS origin (`http://localhost:5173` in repo; **must** be updated to deployed SPA origin before prod deploy). |
| `GEMINI_API_KEY` | Cloudflare Secret (`wrangler secret put`) | Server-side Google AI Studio API key; **never committed**. |

### Firebase Console Provisioning Checklist (Pre-Deploy)
1. **Authentication:** Enable **Google** sign-in provider in Firebase Console → Authentication → Sign-in method. Add authorized domains (`localhost`, `127.0.0.1`, `<project>.web.app`, `<project>.firebaseapp.com`, and any custom domain).
2. **Cloud Firestore:** Create the single `(default)` database in production mode (e.g., `asia-south1`).
3. **First Coordinator Bootstrap:** Sign in once via Google at `/login` (auto-provisions `/users/{uid}` with `role: "citizen"`). Then open Firebase Console → Firestore → `users/{uid}` and manually change `role` to `"coordinator"`.

---

## 7.3 Emulator Installation & Testing Instructions

### Configured Emulator Ports (`firebase.json`)
- **Firebase Auth Emulator:** `localhost:9099`
- **Cloud Firestore Emulator:** `localhost:8080` (plus internal hub port `4400`)
- **Firebase Hosting Emulator:** `localhost:5000`
- **Emulator UI:** `http://localhost:4000` (`singleProjectMode: true`)

### Installation & Local Execution
1. **Ensure Java 21+ JRE is installed:**
   ```powershell
   java -version
   # If missing on Windows: winget install EclipseAdoptium.Temurin.21.JRE
   ```
   *(Verified on host: `openjdk version "21.0.13.1" 2026-11-17 LTS` and `cloud-firestore-emulator-v1.22.0.jar` cached under `%USERPROFILE%\.cache\firebase\emulators\`.)*
2. **Start Emulators for Interactive App Development:**
   ```powershell
   # From repo root (uses .firebaserc default "demo-resqnet"):
   firebase.cmd emulators:start --project demo-resqnet
   ```
   Ensure `frontend/.env` sets `VITE_USE_FIREBASE_EMULATORS=true` and `VITE_FIREBASE_PROJECT_ID=demo-resqnet`, then run `npm.cmd run dev` inside `frontend/`.
3. **Run Rules Unit Tests Against Live Firestore Emulator:**
   ```powershell
   # From repo root on a standard (non-sandboxed) host or CI runner:
   firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"
   ```

> [!WARNING]
> **Critical Honesty Note on `frontend/tests/rules.test.ts` (60 Tests):**  
> Direct inspection of `rules.test.ts` reveals two vital facts:
> 1. **Fallback Mechanism:** When the Firestore Emulator is unreachable (`testEnv = null`), tests do **not** run AST parsing—they run literal `rulesContent.toContain(...)` string checks.
> 2. **Live Emulator Coverage Scope:** Even when the Firestore Emulator **is** running (`testEnv !== null`), only **Scenarios 1–24 and 26–30 (29 tests)** execute live `@firebase/rules-unit-testing` `assertSucceeds`/`assertFails` operations (`users` and default-deny). **Scenario 25** tests `demoDataService` in `localStorage`, and **Scenarios 31–60 (30 tests covering `cases`, `public_cases`, `public_tracking`, `resources`, and `audit_logs`) ALWAYS execute `rulesContent.toContain(...)` string checks** rather than live emulator evaluations. Expanding Scenarios 31–60 to live `assertSucceeds`/`assertFails` tests is a recommended pre-production hardening step.

---

## 7.4 Verified Automated Gate Results & Test Suite Breakdown

### Observed Gate Execution (November 30, 2026 — Unmodified Source Code)

| Gate Command | Scope | Result | Observed Output / Notes |
| :--- | :--- | :---: | :--- |
| `cd frontend && npm.cmd run typecheck` | Frontend strict TypeScript (`tsc --noEmit`) | **PASS** | Exit code `0` (`0` errors, zero `any`). |
| `.\frontend\node_modules\.bin\tsc.cmd -p workers\analyze\tsconfig.json --noEmit` | Cloudflare Worker strict TypeScript | **PASS** | Exit code `0` (`0` errors). |
| `cd frontend && npm.cmd run lint` | ESLint (`--max-warnings 0`) | **PASS** | Exit code `0` (`0` errors, `0` warnings). |
| `cd frontend && npm.cmd run design-lint` | `scripts/design-lint.mjs` on `frontend/src/` | **PASS** | Exit code `0` (`0` design violations). |
| `cd frontend && node scripts/verify-mvp.mjs` | Structural, i18n, safety & rules invariant audit | **PASS** | Exit code `0` (**162/162 assertions passed**). |
| `cd frontend && npm.cmd test` | Vitest suite (`14` test files) | **PASS** | Exit code `0` (**184/184 tests passed** in 13.41s; `rules.test.ts` ran static fallback mode because sandbox blocked port `4400`). |
| `firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"` | Live Firestore Emulator rules run | **BLOCKED (Sandbox)** | Exit code `1`: `TIMEOUT: Port 4400 on 127.0.0.1 was not active within 60000ms` inside the restricted agent sandbox. Must be run outside sandbox/in CI before production rules deploy. |
| `cd frontend && npm.cmd run build` | Production Vite + TypeScript bundle | **Prior Pass (Not Re-run)** | Pre-existing `frontend/dist/` (`11/29/2026`, `index-0YG-RbEl.js`) and `PROGRESS.md` record prior pass (`4.84s`); not re-executed in this audit to keep workspace untouched. |

### Vitest Suite Breakdown (14 Files, 184 Tests)

| Test File | Tests | What Is Actually Verified (Mocks vs. Real Code) |
| :--- | :---: | :--- |
| `tests/rules.test.ts` | 60 | 29 `users`/catch-all tests (live emulator when `testEnv` connects, else `toContain` fallback), 1 `localStorage` demo test, 30 static `rulesContent.toContain` tests for `cases`, `public_cases`, `public_tracking`, `resources`, `audit_logs`. |
| `tests/workerProxy.test.ts` | 19 | Real WebCrypto RS256 signing/verification + Worker `handleRequest` against mocked JWKS/Firestore/Gemini `fetch` (auth, ASCII + Bangla digit PII redaction, prompt injection, schema guard, 429/503/504 fallbacks, 100-req surge). |
| `tests/caseService.test.ts` | 17 | 10-state `VALID_STATUS_TRANSITIONS`, error mapping, priority override & verification validation (mocked Firestore SDK). |
| `tests/routeProtection.test.ts` | 15 | Public vs. citizen vs. coordinator guards, fail-closed checks, URL/localStorage tamper resistance, account switching. |
| `tests/userProfileService.test.ts` | 13 | Profile creation, role preservation, UID mismatch, `permission-denied` mapping, anti-stale race protection (mocked Firestore). |
| `tests/resourceService.test.ts` | 12 | Resource CRUD, `quantityCommitted <= quantityTotal` invariant, error mapping (mocked Firestore). |
| `tests/connectedPages.test.tsx` | 10 | Live-wired page rendering & behavior with mocked services/auth (`Dashboard`, `ReportEmergency`, `TrackCase`, `Map`, `Resources`, `Reports`, `CoordinatorDashboard`). |
| `tests/authService.test.ts` | 9 | Google popup/redirect sign-in, sign-out, auth error mapping (mocked Firebase Auth). |
| `tests/demoDataService.test.ts` | 7 | Seed cases/resources, `localStorage` CRUD, tracking ID generation, stats. |
| `tests/dashboardService.test.ts` | 5 | Zero-database baseline calculation, live metrics aggregation, error mapping. |
| `tests/firebaseConfig.test.ts` | 5 | Production env var guards, emulator safety rules. |
| `tests/firebaseSafety.test.ts` | 5 | `validateEmulatorConnection` production block & `demo-*` prefix enforcement. |
| `tests/aiAdvisoryIntegration.test.tsx` | 4 | Coordinator-only UI visibility, PII omission in fetch body, unavailable fallback. |
| `tests/health.test.tsx` | 3 | App boot, `DemoBanner`, `999` disclaimer rendering. |

### Remaining Testing Gaps
1. **Live Firestore Emulator Run:** Execute `firebase.cmd emulators:exec` on an unrestricted host/CI runner, and upgrade `rules.test.ts` Scenarios 31–60 from static string checks to real `assertSucceeds`/`assertFails` emulator tests.
2. **Playwright E2E Suite (`P9`):** `PLANNED` — no `playwright.config.ts` or E2E spec files exist yet in `frontend/`.
3. **Manual QA Checklist (`docs/manual-qa.md`):** `PLANNED` — not yet authored for physical-device GPS, slow 3G, and low-end Android Bangla glyph verification.

---

## 7.5 Deployment Status & Staged Production Sequence

> [!IMPORTANT]
> **Verified Deployment Status (November 30, 2026): NOT DEPLOYED**  
> Zero production URLs are live. Neither Firebase Hosting, Vercel, Cloud Firestore Rules/Indexes, nor the Cloudflare Worker (`workers/analyze`) has been deployed.

### Staged Production Deployment Sequence (`IN PROGRESS`)
1. **Verify Live Rules on Unrestricted JRE Host / CI:** Run `firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"`.
2. **Configure Firebase Project (`resqnet-ce2e5`):** Enable Google Sign-In provider, authorize deployment domain(s), create default Firestore database (`asia-south1`).
3. **Deploy Security Rules & Indexes:** Run `firebase.cmd deploy --only firestore:rules,firestore.indexes --project resqnet-ce2e5`.
4. **Deploy Frontend (Choose Firebase Hosting or Vercel):**
   - **Option A — Firebase Hosting (Spark `৳0`, recommended for NGO / organizational use):** Run `cd frontend && npm.cmd run build && cd .. && firebase.cmd deploy --only hosting --project resqnet-ce2e5`.
   - **Option B — Vercel (`frontend/vercel.json`):** Set `VITE_FIREBASE_*` env vars, Root Directory `frontend`, Build Command `npm run build`, Output Directory `dist`. *(Constraint: Vercel Hobby `$0` plan is restricted to non-commercial / personal use.)*
5. **Bootstrap First Coordinator:** Sign in once via Google on `/login` (creates `users/{uid}` with `role: "citizen"`), then update `role` to `"coordinator"` in Firebase Console → Firestore → `users/{uid}`.
6. **Deploy Optional AI Worker (`workers/analyze/`):** Update `ALLOWED_ORIGIN` in `workers/analyze/wrangler.toml` from `http://localhost:5173` to your deployed frontend origin, then run `cd workers/analyze && npx.cmd wrangler login && npx.cmd wrangler deploy && npx.cmd wrangler secret put GEMINI_API_KEY`. Afterward, set `VITE_AI_PROXY_URL` in frontend hosting and redeploy the frontend.

---

## 7.6 Free-Tier Quotas, Limitations & Cost Claims (Verified)

ResQNet is engineered for **৳0** infrastructure cost without billing accounts, subject to the following provider quotas and architectural caveats:

| Service | Free-Tier Limits | Code-Verified Caveats & Operational Risks |
| :--- | :--- | :--- |
| **Cloud Firestore (Spark)** | **1 GiB** storage; **50,000** reads/day; **20,000** writes/day; **20,000** deletes/day; **10 GiB/month** egress. | **High-Priority Caveat:** While `DashboardPage` recent incidents use `{ limit: 5 }`, `dashboardService.subscribeToDashboardStats`, `ReportsPage`, `MapPage`, and `ResourcesPage` attach unbounded `onSnapshot` listeners (no `limit(50)`). Heavy traffic with many documents can exhaust the 50K/day read quota until pagination/limits are added. |
| **Firebase Hosting (Spark)** | **10 GB** storage; **360 MB/day** (~10 GB/month) transfer. | Sufficient for an initial Vite PWA bundle (~1.1 MB total), though heavy burst traffic may require transfer budgeting. |
| **Firebase Auth (Spark)** | Free Google OAuth sign-in. | Phone/SMS auth has tight limits and is not used. |
| **Cloudflare Workers Free** | **100,000** requests/day; **10 ms** CPU/request. | `rateLimit.ts` uses in-memory per-isolate maps (no KV/Durable Objects), so rate limits reset on cold start or across PoPs. |
| **Google Gemini API Free Tier** | Unpaid tier for `gemini-3.5-flash-lite` (subject to Google AI Studio RPM/RPD limits). | **No uptime SLA**, subject to Google's unpaid-tier data-handling terms (hence strict PII stripping + `422` rejection), and model lifecycle changes (`404` → `503 GEMINI_MODEL_UNAVAILABLE`). |
| **OpenStreetMap Tiles** | Free public tiles (`tile.openstreetmap.org`). | Subject to OSM Tile Usage Policy (no bulk scraping/offline tile hoarding); configurable via `VITE_MAP_TILE_URL`. |
| **Vercel Hobby (Optional Alt)** | `$0` personal/hobby tier. | Explicitly restricted to **non-commercial / personal** use; NGOs/organizations should use Firebase Hosting Spark instead. |

---

## 7.7 Troubleshooting & Incident Recovery

### Common Developer & Operator Issues

| Symptom / Error | Root Cause | Resolution |
| :--- | :--- | :--- |
| **`npm.ps1` / `firebase.ps1 cannot be loaded` (`PSSecurityException`)** | Windows PowerShell ExecutionPolicy blocks `.ps1` wrappers. | Run `npm.cmd`, `npx.cmd`, and `firebase.cmd` instead of `npm` / `firebase`. |
| **`<FirebaseConfigError />` on production build** | Missing `VITE_FIREBASE_API_KEY`, `AUTH_DOMAIN`, or `PROJECT_ID` at build time. | Set all three `VITE_FIREBASE_*` variables in `.env` or hosting dashboard and rebuild. |
| **`Safety Block: Refusing to connect emulators`** | `VITE_USE_FIREBASE_EMULATORS=true` with non-`demo-*` `PROJECT_ID` or in prod build. | Use `VITE_FIREBASE_PROJECT_ID=demo-resqnet` in dev only; set `VITE_USE_FIREBASE_EMULATORS=false` in prod. |
| **Emulator `TIMEOUT: Port 4400` or `EPERM` on `configstore`** | Sandboxed environment blocks localhost ports or `%USERPROFILE%\.config`. | Run on a normal terminal/CI runner, ensure Java 21 JRE is on `PATH`, and check ports `4000`, `4400`, `5000`, `8080`, `9099`. |
| **`auth/unauthorized-domain` on Google Sign-In** | Current hostname is missing from Firebase Auth Authorized Domains. | Add `localhost`, `127.0.0.1`, or deployed domain in Firebase Console → Authentication → Settings. |
| **Signed in, but `/coordinator` shows Access Denied** | First sign-in always creates `users/{uid}` with `role: "citizen"`. | Promote `role` to `"coordinator"` in Firebase Console → Firestore → `users/{uid}` and refresh. |
| **AI Panel shows `"AI analysis temporarily unavailable"`** | `VITE_AI_PROXY_URL` unset, CORS `ALLOWED_ORIGIN` mismatch, missing `GEMINI_API_KEY`, `<10` chars, `422` PII uncertain, or `429` 60s breaker open. | Verify `GET /health` returns `aiConfigured: true`, confirm `ALLOWED_ORIGIN` matches SPA origin, and verify caller's Firestore `role == "coordinator"`. |
| **`DEMO SHOWCASE MODE` banner appears on live Firestore** | Known UI hygiene bug: `DemoBanner` (`show=true`) and `coordinator.demoNotice` render unconditionally. | Tracked in Chapter 6 (`Demo Mode Isolation Cleanup`); pages are still wired to live Firestore. |

### Rollback & Incident Recovery
- **AI Failure / Quota Exhaustion / Kill-Switch:** Delete `GEMINI_API_KEY` (`wrangler secret delete GEMINI_API_KEY`) or unset `VITE_AI_PROXY_URL`. ResQNet immediately operates in 100% deterministic mode with zero downtime.
- **Frontend Regression:** Roll back via `firebase.cmd hosting:rollback` or Vercel instant SHA rollback. Append-only `cases/{id}/events` and `audit_logs` preserve full incident history.
- **Rules Regression:** Re-deploy verified baseline `firestore.rules` via `firebase.cmd deploy --only firestore:rules --project resqnet-ce2e5`.
