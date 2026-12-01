# ResQNet — Final Production Remediation Report

**Date:** December 1, 2026  
**Target Firebase Project:** `resqnet-ce2e5` (Project Number `853606224429`, Web App `1:853606224429:web:44c81732c5999c141a5ea4`)  
**GitHub Repository:** `https://github.com/realutsha/ResQNet` (`HEAD` at `6fa7a55` + local remediation changes)  
**Final Verdict:** **CODE & EMULATOR VERIFIED — READY FOR AUTHORIZED DEPLOYMENT** *(All code defects resolved; 194/194 Vitest tests, 63/63 live Firestore Emulator rules scenarios, and 4/4 Playwright E2E smoke tests against Auth + Firestore Emulators pass. Live production deployment to Firebase & Vercel remains pending explicit owner authorization and Vercel CLI authentication / env var provisioning.)*

---

## 1. Defects Discovered

1. **[CRITICAL — Discovered via Live Playwright E2E] `serverTimestamp()` Inside Array in `caseService.createCase`:**
   - `frontend/src/shared/services/caseService.ts` placed `serverTimestamp()` inside the `trackingData.timeline` array (`timeline: [{ status: "SUBMITTED", timestamp: serverTimestamp() }]`). Cloud Firestore rejects `serverTimestamp()` inside array values at `batch.commit()`, which blocked all new emergency report submissions against the real Firestore Emulator (and would have failed 100% of live submissions in production).
   - Additionally, `ReportEmergencyPage.tsx` checked `err instanceof Error` while `mapFirestoreCaseError` returned a plain object `{ code, message }`, causing the underlying Firestore error message to be masked, and displayed a stale `"Step 3"` notice.

2. **[HIGH] Unconditional Demo UI Indicators in Live Application:**
   - `frontend/src/components/AppShell.tsx` unconditionally rendered `<DemoBanner />` (`"DEMO SHOWCASE MODE ACTIVE — Browser Local Storage"`).
   - `frontend/src/pages/CoordinatorDashboardPage.tsx` unconditionally rendered `coordinator.demoNotice` and `auth.demoNotice`.
   - `frontend/src/pages/LoginPage.tsx` unconditionally rendered `auth.demoNotice`.

3. **[HIGH] `MapPage.tsx` Reliability, XSS Escaping, Tile Config, and Broken Tracking Links:**
   - `caseService.subscribeToPublicCases(...)` omitted an `onError` callback, leaving `loading = true` indefinitely if Firestore failed or rejected reads.
   - `L.tileLayer(...)` hardcoded `"https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"`, ignoring `VITE_MAP_TILE_URL` and omitting `tileerror` / `tileload` handling.
   - Leaflet `bindPopup(popupHtml)` interpolated `reference`, `priority`, `districtName`, and `disasterType` without HTML escaping.
   - Because `/public_cases` intentionally omits `trackingToken`, `MapPage.tsx` generated broken `/track?token=` links with empty tokens in both the popup and sidebar.
   - `useEffect` hooks depending on `[t]` caused repeated map re-initialization and subscription churn when `useTranslation()` returned a new function reference across renders (surfacing as worker OOM in mocked unit tests).

4. **[MEDIUM] Unbounded Firestore `onSnapshot` Listeners & Missing Pagination:**
   - `dashboardService.ts` (`getDashboardStats`, `subscribeToDashboardStats`), `caseService.ts` (`getCases`, `subscribeToCases`, `subscribeToPublicCases`), `resourceService.ts` (`getResources`, `subscribeToResources`), `ReportsPage.tsx`, `ResourcesPage.tsx`, `CoordinatorDashboardPage.tsx`, and `MapPage.tsx` lacked default `.limit()` bounds and cursor pagination (`startAfter`).
   - `firestore.indexes.json` lacked `createdAt DESC` composite index variants for `resources` (`category`, `status`).

5. **[MEDIUM] Firestore Security Rules Gaps & Static-Only Rules Tests (Scenarios 31–60):**
   - `firestore.rules` allowed non-coordinators to create arbitrary `cases/{caseId}/events/{eventId}` documents without verifying initial batch creation (`toState == 'SUBMITTED'`, `fromState == ''`).
   - `isValidPublicTracking(token)` did not verify 24-character base62 format (`^[A-Za-z0-9]{24}$`) or `status == 'SUBMITTED'` on creation, and `public_tracking` / `public_cases` / `resources` updates did not enforce strict `hasOnly` field sets.
   - `isValidCaseUpdate()` did not lock `originalMessage`, `disasterType`, `isDemo`, or enforce `isValidVerification` and `priorityReason` on priority overrides.
   - `frontend/tests/rules.test.ts` Scenarios 31–60 only executed static `rulesContent.toContain(...)` substring checks instead of live `@firebase/rules-unit-testing` assertions.

---

## 2. Files Modified / Added

### Modified
- [`firestore.rules`](file:///e:/ResQqnet/firestore.rules)
- [`firestore.indexes.json`](file:///e:/ResQqnet/firestore.indexes.json)
- [`frontend/.env.example`](file:///e:/ResQqnet/frontend/.env.example)
- [`frontend/package.json`](file:///e:/ResQqnet/frontend/package.json)
- [`frontend/package-lock.json`](file:///e:/ResQqnet/frontend/package-lock.json)
- [`frontend/vite.config.ts`](file:///e:/ResQqnet/frontend/vite.config.ts)
- [`frontend/src/vite-env.d.ts`](file:///e:/ResQqnet/frontend/src/vite-env.d.ts)
- [`frontend/src/shared/api/firebase.ts`](file:///e:/ResQqnet/frontend/src/shared/api/firebase.ts)
- [`frontend/src/shared/types/case.ts`](file:///e:/ResQqnet/frontend/src/shared/types/case.ts)
- [`frontend/src/shared/types/resource.ts`](file:///e:/ResQqnet/frontend/src/shared/types/resource.ts)
- [`frontend/src/shared/services/caseService.ts`](file:///e:/ResQqnet/frontend/src/shared/services/caseService.ts)
- [`frontend/src/shared/services/dashboardService.ts`](file:///e:/ResQqnet/frontend/src/shared/services/dashboardService.ts)
- [`frontend/src/shared/services/resourceService.ts`](file:///e:/ResQqnet/frontend/src/shared/services/resourceService.ts)
- [`frontend/src/components/AppShell.tsx`](file:///e:/ResQqnet/frontend/src/components/AppShell.tsx)
- [`frontend/src/pages/CoordinatorDashboardPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/CoordinatorDashboardPage.tsx)
- [`frontend/src/pages/LoginPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/LoginPage.tsx)
- [`frontend/src/pages/MapPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/MapPage.tsx)
- [`frontend/src/pages/ReportEmergencyPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/ReportEmergencyPage.tsx)
- [`frontend/src/pages/ReportsPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/ReportsPage.tsx)
- [`frontend/src/pages/ResourcesPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/ResourcesPage.tsx)
- [`frontend/src/locales/en.json`](file:///e:/ResQqnet/frontend/src/locales/en.json)
- [`frontend/src/locales/bn.json`](file:///e:/ResQqnet/frontend/src/locales/bn.json)
- [`frontend/tests/health.test.tsx`](file:///e:/ResQqnet/frontend/tests/health.test.tsx)
- [`frontend/tests/connectedPages.test.tsx`](file:///e:/ResQqnet/frontend/tests/connectedPages.test.tsx)
- [`frontend/tests/rules.test.ts`](file:///e:/ResQqnet/frontend/tests/rules.test.ts)

### Added
- [`frontend/src/shared/utils/sanitize.ts`](file:///e:/ResQqnet/frontend/src/shared/utils/sanitize.ts)
- [`frontend/tests/mapAndSanitize.test.tsx`](file:///e:/ResQqnet/frontend/tests/mapAndSanitize.test.tsx)
- [`frontend/playwright.config.ts`](file:///e:/ResQqnet/frontend/playwright.config.ts)
- [`frontend/e2e/smoke.spec.ts`](file:///e:/ResQqnet/frontend/e2e/smoke.spec.ts)
- [`ai-poc/FINAL_REMEDIATION_REPORT.md`](file:///e:/ResQqnet/ai-poc/FINAL_REMEDIATION_REPORT.md)

---

## 3. Fixes Implemented

1. **Demo UI Gating (`isDemoModeEnabled`):**
   - Added `isDemoModeEnabled()` in [`firebase.ts`](file:///e:/ResQqnet/frontend/src/shared/api/firebase.ts) returning `true` strictly when `VITE_DEMO_MODE === "true"`.
   - Gated `<DemoBanner show={isDemoMode} />` in [`AppShell.tsx`](file:///e:/ResQqnet/frontend/src/components/AppShell.tsx), `coordinator.demoNotice` in [`CoordinatorDashboardPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/CoordinatorDashboardPage.tsx), and `auth.demoNotice` in [`LoginPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/LoginPage.tsx).
   - Preserved `demoDataService` and `DemoBanner` for explicit `VITE_DEMO_MODE=true` demo runs.

2. **`MapPage` Reliability, Tile Config, XSS Protection & Tracking Link Guard:**
   - Added [`sanitize.ts`](file:///e:/ResQqnet/frontend/src/shared/utils/sanitize.ts) with `escapeHtml()`, `isValidTrackingToken()` (`^[A-Za-z0-9]{24}$`), and `resolveSafeMapTileUrl()`.
   - Updated [`MapPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/MapPage.tsx) to pass `onError` to `subscribeToPublicCases`, read `VITE_MAP_TILE_URL` safely with `https://tile.openstreetmap.org/{z}/{x}/{y}.png` fallback, handle Leaflet `tileerror` / `tileload` events with a non-blocking warning banner, escape all popup HTML fields, omit `/track?token=` links whenever `trackingToken` is empty or invalid, localize map status copy across `en.json` / `bn.json`, and stabilize effect hooks using `tRef`.
   - Updated [`ReportsPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/ReportsPage.tsx) to also gate `/track?token=` links with `isValidTrackingToken()`.

3. **Case Submission Fix (`caseService.ts` & `ReportEmergencyPage.tsx`):**
   - Replaced `serverTimestamp()` inside `trackingData.timeline` array with `Timestamp.now()` in [`caseService.ts`](file:///e:/ResQqnet/frontend/src/shared/services/caseService.ts).
   - Updated [`ReportEmergencyPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/ReportEmergencyPage.tsx) error extraction to surface structured Firestore error messages cleanly and removed stale `"Step 3"` notice text.

4. **Bounded Firestore Listeners & Cursor Pagination:**
   - Bounded `caseService` (`DEFAULT_CASE_QUERY_LIMIT = 50`, `MAX_CASE_QUERY_LIMIT = 200`), `resourceService` (`DEFAULT_RESOURCE_QUERY_LIMIT = 50`, `MAX_RESOURCE_QUERY_LIMIT = 200`), and `dashboardService` (`DEFAULT_DASHBOARD_WINDOW_LIMIT = 200`, `orderBy("createdAt", "desc")`).
   - Added `startAfterDoc` cursor pagination (`getCases`, `getPublicCases`, `getResourcesPage`) and `"Load More"` UI controls in [`ReportsPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/ReportsPage.tsx) and [`ResourcesPage.tsx`](file:///e:/ResQqnet/frontend/src/pages/ResourcesPage.tsx) while keeping the latest 50 items subscribed in real time.
   - Updated [`firestore.indexes.json`](file:///e:/ResQqnet/firestore.indexes.json) with `(category, createdAt DESC)`, `(status, createdAt DESC)`, and `(category, status, createdAt DESC)` composite indexes for `resources`.

5. **Firestore Security Rules Hardening & Emulator-Backed Test Suite:**
   - Hardened [`firestore.rules`](file:///e:/ResQqnet/firestore.rules):
     - Added `isValidVerification()`, `originalMessage` / `disasterType` / `isDemo` immutability, `hasOnly` schema lock, and mandatory `priorityReason` on priority overrides in `isValidCaseUpdate()`.
     - Replaced permissive `cases/{caseId}/events/{eventId}` create rule with `isValidCoordinatorCaseEvent()` and `isValidInitialCaseEvent(caseId)` (requiring `!exists(...) && existsAfter(...)` on initial `SUBMITTED` batch creation).
     - Enforced `^[A-Za-z0-9]{24}$` token validation and initial `SUBMITTED` status in `isValidPublicTracking(token)`, plus `hasOnly` schema locks on `public_cases`, `public_tracking`, and `resources` updates.
     - Enforced initial `SUBMITTED` / `UNASSESSED` / `UNVERIFIED` state on non-coordinator `public_cases` creation and `actorEmail is string` in `isValidAuditLog`.
   - Upgraded [`rules.test.ts`](file:///e:/ResQqnet/frontend/tests/rules.test.ts) Scenarios 31–60 (plus new Scenarios 61–63) to real `@firebase/rules-unit-testing` `assertSucceeds`/`assertFails` assertions, and made `beforeAll` fail loudly whenever `FIRESTORE_EMULATOR_HOST` or `REQUIRE_FIRESTORE_EMULATOR=true` is set.

---

## 4. Tests Executed and Actual Results

| Check / Suite | Exact Command | Exit Code | Actual Result |
| :--- | :--- | :---: | :--- |
| **Frontend TypeScript (strict)** | `cd frontend && npm.cmd run typecheck` | `0` | **PASS** — `tsc --noEmit` returned 0 errors |
| **Worker TypeScript (strict)** | `.\frontend\node_modules\.bin\tsc.cmd -p workers\analyze\tsconfig.json --noEmit` | `0` | **PASS** — 0 errors |
| **ESLint** | `cd frontend && npm.cmd run lint` | `0` | **PASS** — 0 errors, 0 warnings (`--max-warnings 0`) |
| **Design Lint** | `cd frontend && npm.cmd run design-lint` | `0` | **PASS** — 0 design violations |
| **MVP Invariants & i18n Audit** | `cd frontend && node scripts/verify-mvp.mjs` | `0` | **PASS** — **162/162** assertions passed |
| **Vitest Unit & Integration Suite** | `cd frontend && npm.cmd test` | `0` | **PASS** — **15/15** test files, **194/194** tests passed (`8.07s`) |
| **Production Vite Build** | `cd frontend && npm.cmd run build` | `0` | **PASS** — compiled `dist/` in `4.90s` (`index-CfjH2yvS.js` `1,125.53 kB` / `298.07 kB` gzip) |
| **Live Firestore Emulator Rules Suite** | `firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"` | `0` | **PASS** — **63/63** emulator-backed rules tests passed (`6.01s`, Java 21 + `cloud-firestore-emulator-v1.22.0.jar`, `2.60 GB` free RAM) |
| **Playwright E2E Smoke Suite (Auth + Firestore Emulators)** | `firebase.cmd emulators:exec --only auth,firestore --project demo-resqnet "cd frontend && npm.cmd run test:e2e"` | `0` | **PASS** — **4/4** browser tests passed (`7.3s`, Microsoft Edge headless, `workers: 1`) |

---

## 5. Remaining Blockers

1. **Vercel CLI Authentication & Project Linking:** `vercel.cmd whoami` reports `> Logged out.`, and neither `.vercel/` nor `frontend/.vercel/` is linked.
2. **Production Environment Variables Not Provisioned Locally or Verified on Vercel:** No `.env` / `.env.production` exists locally (by design, to avoid committing secrets). Production `VITE_FIREBASE_*` values for `resqnet-ce2e5` must be configured in Vercel Project Settings (or `.env.production` at deploy time) before building for production—otherwise the built app intentionally halts at `<FirebaseConfigError />`.
3. **GitHub Sync Pending Commit & Push Authorization:** Local working tree changes (`firestore.rules`, `firestore.indexes.json`, `frontend/`, `workers/`, `docs/`, `ai-poc/`) have not been committed or pushed to `https://github.com/realutsha/ResQNet` (`HEAD` remains `6fa7a55`).
4. **Live `resqnet-ce2e5` Console Verification (Outside Read-Only Scope):** Google Sign-In provider activation, authorized Vercel/Firebase Hosting domains, Firestore database creation (`asia-south1`), and post-deploy first coordinator bootstrap (`users/{uid}.role = "coordinator"`) could not be inspected/executed without modifying production configuration.
5. **Cloudflare Worker (`workers/analyze`) Optional Advisory Proxy:** Not deployed; frontend falls back cleanly to manual coordinator triage when `VITE_AI_PROXY_URL` is unset.

---

## 6. Deployment Readiness

| Component | Inspection Result | Status |
| :--- | :--- | :---: |
| **Firebase Project (`resqnet-ce2e5`)** | Authenticated via `firebase.cmd projects:list`; Web App `1:853606224429:web:44c81732c5999c141a5ea4` registered (`firebase.cmd apps:list`) | **Ready for Rules/Indexes Deploy** |
| **Firestore Rules & Indexes** | `firestore.rules` and `firestore.indexes.json` validated cleanly against live Firestore Emulator (`63/63` scenarios pass) | **Ready to Deploy** |
| **SPA Routing Configuration** | `frontend/vercel.json` (`/(.*) -> /index.html`) and `firebase.json` (`** -> /index.html`) both configured | **Ready** |
| **Production Build Output** | `tsc && vite build` succeeds cleanly (`0` errors); dev emulator guards strip `demo-*` fallbacks in prod | **Ready (requires Vercel `VITE_FIREBASE_*` env vars)** |
| **Authentication Configuration** | Client Google Auth + fail-closed `RequireCoordinator` + `/users/{uid}` rules verified locally; live Console Google provider & authorized domain allowlist require owner check | **Pending Console Check** |
| **Vercel Deployment Settings** | Root Directory: `frontend`, Framework: `Vite`, Build: `npm run build`, Output: `dist`, Node `20.x`/`22.x`; `vercel.cmd` currently logged out | **Pending Auth & Env Vars** |

---

## 7. Exact Next Deployment Commands

Run these commands only after explicit deployment authorization:

1. **Deploy Firestore Rules & Composite Indexes to `resqnet-ce2e5`:**
   ```powershell
   firebase.cmd deploy --only firestore:rules,firestore:indexes --project resqnet-ce2e5
   ```

2. **Retrieve Web App Firebase Config (for Vercel `VITE_FIREBASE_*` env vars):**
   ```powershell
   firebase.cmd apps:sdkconfig WEB 1:853606224429:web:44c81732c5999c141a5ea4 --project resqnet-ce2e5
   ```

3. **Authenticate Vercel, Link `frontend/`, and Set Production Environment Variables:**
   ```powershell
   vercel.cmd login
   cd frontend
   vercel.cmd link
   vercel.cmd env add VITE_FIREBASE_API_KEY production
   vercel.cmd env add VITE_FIREBASE_AUTH_DOMAIN production
   vercel.cmd env add VITE_FIREBASE_PROJECT_ID production   # resqnet-ce2e5
   vercel.cmd env add VITE_FIREBASE_STORAGE_BUCKET production
   vercel.cmd env add VITE_FIREBASE_MESSAGING_SENDER_ID production
   vercel.cmd env add VITE_FIREBASE_APP_ID production
   vercel.cmd env add VITE_USE_FIREBASE_EMULATORS production # false
   vercel.cmd env add VITE_DEMO_MODE production             # false
   vercel.cmd env add VITE_MAP_TILE_URL production          # https://tile.openstreetmap.org/{z}/{x}/{y}.png
   ```

4. **Deploy Frontend to Production (Vercel, or Spark Firebase Hosting):**
   - **Option A — Vercel:**
     ```powershell
     cd frontend
     vercel.cmd --prod
     ```
   - **Option B — Firebase Hosting (Spark Free Tier, no Vercel Hobby non-commercial restriction):**
     ```powershell
     # With production VITE_FIREBASE_* env vars set in shell:
     cd frontend && npm.cmd run build && cd ..
     firebase.cmd deploy --only hosting --project resqnet-ce2e5
     ```

5. **Post-Deploy Firebase Console Finalization:**
   - Enable **Google** under *Authentication → Sign-in method* in Firebase Console for `resqnet-ce2e5`.
   - Add the deployed production domain (`*.vercel.app` or `resqnet-ce2e5.web.app`) under *Authentication → Settings → Authorized domains*.
   - Sign in once with the coordinator Google account, then promote `users/{uid}.role` to `"coordinator"` in Firestore Console.
