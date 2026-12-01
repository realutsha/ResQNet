# ResQNet — Vercel Production Verification Report (Task 4)

**Audit Date:** November 30, 2026  
**GitHub Repository:** `https://github.com/realutsha/ResQNet.git` *(Verified `origin` remote; local `HEAD = 6fa7a55`)*  
**Target Firebase Project:** `resqnet-ce2e5`  
**Auditor Role:** Senior Frontend Deployment Engineer & Production QA Engineer  
**Final Verdict:** **`FAIL`** *(**Production Deployment Verification: FAIL** — No live Vercel deployment of the current Firebase/AI codebase exists or is accessible; GitHub `HEAD` `6fa7a55` predates all live Firestore/AI wiring; local `npm.cmd run build` compiles cleanly with zero leaked secrets, but lacks production `VITE_FIREBASE_*` vars and exposes 3 frontend runtime bugs.)*

---

## 1. Deployment Status (Actual Observed State)

| Inspection Item | Verified Reality (Local & CLI) | Status |
| :--- | :--- | :---: |
| **Vercel Project Linking (`.vercel/`)** | Absent in both `e:\ResQqnet\.vercel` and `e:\ResQqnet\frontend\.vercel` (`Test-Path` = `False`). | **NOT LINKED** |
| **Vercel CLI Authentication** | `Vercel CLI 66.6.0` installed; prior report (`FINAL_PRODUCTION_LAUNCH_REPORT.md`) recorded `vercel.cmd whoami` → **Logged out**. In sandbox, `vercel.cmd whoami` hit `EPERM` on `~\AppData\Roaming\com.vercel.cli\Data`. | **UNAUTHENTICATED / BLOCKED** |
| **Production Domain & HTTPS** | Zero `*.vercel.app` or custom production URLs exist anywhere in repository configuration or code (`docs/PRODUCTION_READINESS.md` only contains placeholder `<project-name>.vercel.app`). | **NOT DEPLOYED** |
| **GitHub Repository Sync (`realutsha/ResQNet`)** | `git log` shows **`HEAD = 6fa7a55`** (`feat: complete ResQNet showcase foundation and Step 3D.1 security rules`, Nov 24, 2026). All live Firebase services (`caseService.ts`, `dashboardService.ts`, `resourceService.ts`), `FirebaseConfigError.tsx`, `AiAdvisoryPanel.tsx`, `workers/analyze/`, and updated `firestore.rules` remain **uncommitted/untracked in the local working tree** and **not pushed to GitHub**. | **CRITICAL MISMATCH** |
| **Vercel Hobby Terms Check** | `frontend/vercel.json` configures SPA rewrites (`/(.*) -> /index.html`). However, Vercel Hobby (`$0`) is restricted to **non-commercial / personal use**; Firebase Hosting Spark (`firebase.json`) is recommended for NGO/organizational deployment. | **CONDITIONAL** |

> **Critical Implication:** If Vercel auto-built from GitHub `realutsha/ResQNet` `main` (`6fa7a55`), it would deploy the **old offline `localStorage` showcase**, NOT the live Cloud Firestore + AI Advisory application in the current working tree.

---

## 2. Build Verification (`frontend/`)

Executed locally against the current working tree on November 30, 2026:

| Gate / Artifact | Command / File | Result | Observed Output |
| :--- | :--- | :---: | :--- |
| **TypeScript Check** | `cd frontend && npm.cmd run typecheck` | **PASS** | Exit `0` (`0` errors, strict mode) |
| **ESLint** | `cd frontend && npm.cmd run lint` | **PASS** | Exit `0` (`0` errors, `0` warnings) |
| **Design Linter** | `cd frontend && npm.cmd run design-lint` | **PASS** | Exit `0` (`0` violations) |
| **Production Vite Build** | `cd frontend && npm.cmd run build` | **PASS** | Exit `0` (`10.19s`); `dist/index.html` (`0.66 kB`), `dist/assets/index-CMRzDWck.css` (`37.54 kB`), `dist/assets/index-0YG-RbEl.js` (`1,118.58 kB` / `295.70 kB` gzip) |
| **Bundle Size Check** | Vite rollup warning | **WARNING** | Main JS chunk exceeds `500 kB` (`1,118.58 kB` raw / `295.70 kB` gzip); `routes/index.tsx` eagerly imports all 9 pages without `React.lazy` or `manualChunks`. |
| **SPA Routing Config** | `frontend/vercel.json` | **PASS (Static)** | `rewrites: [{ "source": "/(.*)", "destination": "/index.html" }]` ensures deep links/refreshes resolve to React Router. |
| **Prod Env Readiness** | `.env` / `frontend/.env*` | **FAIL (Local Build)** | No `.env` files exist locally; scanning `dist/assets/index-0YG-RbEl.js` confirms `resqnet-ce2e5` (`0` matches) and `AIzaSy` (`0` matches), meaning this compiled bundle **halts at `<FirebaseConfigError />`** unless built with Vercel/CI `VITE_FIREBASE_*` env vars. |

---

## 3. Frontend Route Verification (Code & Test Inspection vs. Live Prod)

All 9 routes in `frontend/src/routes/index.tsx` were inspected in source code and tested locally via `connectedPages.test.tsx` (`10/10` PASS) and `health.test.tsx` (`3/3` PASS), **not** against a live Vercel domain:

| Route | Component | Access Control | Local Code / Test Verification | Live Prod Status |
| :--- | :--- | :--- | :--- | :---: |
| `/` | `DashboardPage` | Public | Live `/public_cases` (`limit: 5`) + `dashboardService` KPIs; displays error banner on Firestore failure. | **UNVERIFIED** |
| `/reports` | `ReportsPage` | Public (Role-Scoped) | Coordinator → all `/cases`; Citizen → own `/cases`; Visitor → `/public_cases` (unbounded `onSnapshot`). | **UNVERIFIED** |
| `/report` | `ReportEmergencyPage` | Public | Single-screen emergency form + BD phone/bounds validation + `caseService.createCase()` atomic write. | **UNVERIFIED** |
| `/map` | `MapPage` | Public | Leaflet + OSM tiles on `/public_cases`. **Bugs found:** missing `onError` callback and empty `?token=` links. | **UNVERIFIED** |
| `/track` | `TrackCasePage` | Public | Queries `/public_tracking/{token}` (`?token=` or `?id=`) with 5-stage progress stepper. | **UNVERIFIED** |
| `/resources` | `ResourcesPage` | Public Read / Coord Write | Live `/resources` subscription + coordinator CRUD modals. **Gap:** hardcodes Sylhet coords on add. | **UNVERIFIED** |
| `/login` | `LoginPage` | Public | Google Sign-In + profile role badge + 999 notice. | **UNVERIFIED** |
| `/access-denied` | `AccessDeniedPage` | Public | Displays citizen role notice + safe links to `/`, `/report`, `/track`. | **UNVERIFIED** |
| `/coordinator`, `/ops` | `CoordinatorDashboardPage` | `RequireCoordinator` | Fail-closed guard + urgent triage queue + `<AiAdvisoryPanel />`. **Bug:** unconditional `demoNotice`. | **UNVERIFIED** |
| `/ops/*`, `*` | Redirects | — | `/ops/*` → `/coordinator`; `*` → `/`. | **UNVERIFIED** |

---

## 4. Firebase Integration Verification

- **Locally Verified (`firebase.ts`, `firebaseConfig.test.ts`, `firebaseSafety.test.ts`):**
  - Production build strips `demo-*` dev fallbacks (`demo-resqnet`: `0` matches, `demo-api-key`: `0` matches in `dist/`).
  - `validateEmulatorConnection()` strictly blocks emulator attachment in production builds (`isProd: true`).
  - Missing `VITE_FIREBASE_API_KEY`, `AUTH_DOMAIN`, or `PROJECT_ID` in production renders `<FirebaseConfigError />` cleanly rather than falling back to `demoDataService`.
  - **Accidental Demo-Mode UI Bug (`HIGH`):** Although pages read/write live Firestore, `AppShell.tsx:54` renders `<DemoBanner />` (`"DEMO SHOWCASE MODE ACTIVE — Browser Local Storage"`) unconditionally, and `CoordinatorDashboardPage.tsx:137-147` renders `coordinator.demoNotice` unconditionally.
- **Live Production Firebase (`resqnet-ce2e5`) Verification:** **NOT VERIFIED** — No deployed frontend exists, Firebase CLI is unauthenticated in sandbox, and authorized production Vercel domains in Firebase Console could not be inspected.

---

## 5. Authentication Verification

- **Locally Verified (`authService.test.ts` 9/9, `userProfileService.test.ts` 13/13, `routeProtection.test.ts` 15/15):**
  - Google Auth (`signInWithPopup` + `signInWithRedirect` fallback + `handleRedirectResult`), `users/{uid}` citizen-locked provisioning (`role: "citizen"`), `roleService` 4-invariant coordinator check, and fail-closed `RequireCoordinator` redirects (`/login` / `/access-denied`) pass unit and invariant tests.
- **Live Production Auth Verification:** **NOT VERIFIED** — Live Google OAuth popup/redirect, session persistence across browser refreshes on HTTPS, authorized domain allowlisting (`*.vercel.app`), and live Firestore `/users/{uid}` creation/promotion could not be tested without a live deployment.

---

## 6. Mobile Responsiveness & Localization Audit (Code Inspection)

- **Mobile Layout (`AppShell.tsx` + all 9 pages):**
  - `AppShell.tsx` implements a responsive sticky header (`h-14`) with a mobile hamburger drawer (`md:hidden`) and `max-w-7xl px-4 sm:px-6` container.
  - All data tables (`DashboardPage.tsx:259`, `ReportsPage.tsx:425`, `ResourcesPage.tsx:288`) use `overflow-x-auto` horizontal scroll wrappers, and all form/dashboard grids collapse cleanly (`grid-cols-1` on mobile).
  - **Bandwidth Concern for Rural Bangladesh:** Unsplit `1,118.58 kB` (`295.70 kB` gzip) JS bundle + unconfigured `vite-plugin-pwa` increases initial load latency on 2G/3G mobile devices.
- **English / Bangla Switching (`i18n`):**
  - `verify-mvp.mjs` confirms 100% key symmetry between `bn.json` (default) and `en.json`, plus `toBanglaDigits()`.
  - **Localization Bugs Found:** Residual hardcoded English strings exist in `ReportEmergencyPage.tsx` (`District`, `Public Case Reference`, `Secure Tracking Token:`, `Submission Error:`), `ReportsPage.tsx` (`Verification:`, `Open Public Tracking View`), `ResourcesPage.tsx` (`Add New Resource`, `Edit Resource`, category options), and `MapPage.tsx` (`Loading...`, `Loading incidents from Firestore...`), plus `en.json` `track.subtitle` still mentions an `"8-character Tracking ID"` instead of the 24-character token.
- **Live Mobile Viewport Browser Testing:** **NOT EXECUTED** (no live Vercel deployment).

---

## 7. AI Integration Status

- Per [`ai-poc/CLOUDFLARE_WORKER_READINESS_REPORT.md`](file:///e:/ResQqnet/ai-poc/CLOUDFLARE_WORKER_READINESS_REPORT.md) (Task 3), the Cloudflare Worker (`workers/analyze/`) is **NOT deployed** (`wrangler` not installed/authenticated; `ALLOWED_ORIGIN` still `http://localhost:5173`).
- **Locally Verified Frontend Integration (`aiAdvisoryService.ts`, `AiAdvisoryPanel.tsx`, `aiAdvisoryIntegration.test.tsx` 4/4 PASS):**
  - `VITE_AI_PROXY_URL` absent in `dist/` (`workers\.dev`: `0` matches).
  - Sends `Authorization: Bearer <Firebase_ID_Token>` and `{ caseId, description }` only (omitting `contact`, `medical_details`, `address_text`) with `12,000 ms` `AbortController` timeout.
  - Unconfigured `VITE_AI_PROXY_URL` or any proxy error/timeout falls back gracefully to `"AI analysis temporarily unavailable. Continue with manual assessment."` without blocking emergency reporting.
- **Live Worker Endpoint Integration:** **NOT CONFIGURED / NOT DEPLOYED** (no live `workers.dev` endpoint exists).

---

## 8. Security Findings

### Production JS Bundle Secret Scan (`frontend/dist/assets/index-0YG-RbEl.js`)
Executed directly against the freshly compiled production bundle:

| Secret / Credential Pattern | Matches in `dist/` | Verdict |
| :--- | :---: | :---: |
| `GEMINI_API_KEY` | `0` | **PASS** |
| `BEGIN PRIVATE KEY` / `service_account` / `firebase-admin` | `0` | **PASS** |
| `AIzaSy` (Firebase API key) / `resqnet-ce2e5` | `0` | **PASS** *(zero env vars baked into local build)* |
| `demo-resqnet` / `demo-api-key` | `0` | **PASS** *(dev fallbacks stripped from prod build)* |
| `workers\.dev` | `0` | **PASS** *(AI proxy unconfigured)* |

### Application Security Findings
1. **No Frontend Secrets or Admin SDKs:** Confirmed zero admin credentials, zero Gemini keys, and zero Cloudflare secrets in `frontend/src/` or `frontend/dist/`.
2. **Fail-Closed Coordinator Guard:** `RequireCoordinator.tsx` + `roleService.ts` strictly deny `/coordinator` and `/ops` until verified `users/{uid}.role === "coordinator"` is loaded.
3. **XSS Risk Check (`MapPage.tsx:184-194`):** Leaflet `bindPopup(popupHtml)` interpolates `item.reference`, `item.priority`, `districtName`, and `item.disasterType` into raw HTML string templates rather than escaping or using DOM nodes—low risk currently because `district` / `disasterType` are strings from Firestore, but should be HTML-escaped before production launch.

---

## 9. Production Smoke-Test Results

- **Live Vercel Production Smoke Tests (`https://<domain>.vercel.app`):** **NOT EXECUTED**
  - **Reason:** No live Vercel project is linked or deployed (`.vercel/` absent, CLI unauthenticated, zero `*.vercel.app` URLs exist, and sandbox has no external network access).
  - **Write Safety Honored:** Zero fake emergency reports or production database mutations were attempted.
- **Local Automated Regression Suite (November 30, 2026):**
  - `vitest run`: **14/14 files, 185/185 tests PASS** (`connectedPages.test.tsx` 10/10, `health.test.tsx` 3/3, `routeProtection.test.ts` 15/15, `workerProxy.test.ts` 20/20, `rules.test.ts` 60/60 static fallback, etc.).
  - `node scripts/verify-mvp.mjs`: **162/162 assertions PASS**.

---

## 10. Bugs & Blockers

### Deployment Blockers (Preventing Production Verification)
1. **No Live Vercel Deployment Exists:** Project is not linked (`.vercel/` missing), Vercel CLI is unauthenticated, and no production URL exists.
2. **GitHub `realutsha/ResQNet` (`6fa7a55`) Out of Sync:** Live Firebase services, security rules, AI proxy, and connected pages exist only in the uncommitted local working tree.
3. **No Production `.env` / Hosting Env Vars Provisioned:** Local `dist/` compiles without `VITE_FIREBASE_*` vars (halts at `<FirebaseConfigError />`).
4. **Vercel Hobby Plan Licensing Constraint:** Vercel Hobby (`$0`) prohibits commercial/organizational use; NGO deployment should use Firebase Hosting Spark (`firebase.json`) unless upgraded or strictly personal.
5. **Cloudflare Worker (`VITE_AI_PROXY_URL`) Not Deployed:** AI advisory panel will display unavailable fallback in production until Task 3 deployment is authorized.

### Code Bugs Discovered During Verification
6. **`[HIGH]` Unconditional Demo Banners (`AppShell.tsx:54`, `CoordinatorDashboardPage.tsx:137`):** Displays `"DEMO SHOWCASE MODE ACTIVE — Browser Local Storage"` and `coordinator.demoNotice` on live Firestore builds.
7. **`[HIGH]` `MapPage.tsx` Missing `onError` Callback (`MapPage.tsx:35-82`):** `subscribeToPublicCases` omits the `onError` handler, leaving `loading = true` indefinitely if Firestore rejects or is offline.
8. **`[MEDIUM]` `MapPage.tsx` Broken `/track?token=` Links (`MapPage.tsx:43, 192, 369`):** `/public_cases` intentionally omits `trackingToken`, so `MapPage` generates links to `/track?token=` with an empty token.
9. **`[MEDIUM]` Unbounded `onSnapshot` Listeners:** `ReportsPage.tsx`, `MapPage.tsx`, `ResourcesPage.tsx`, and `dashboardService.ts` lack `.limit()`, risking Spark `50K/day` read-quota exhaustion.
10. **`[MEDIUM]` Hardcoded English Strings & Stale `track.subtitle` Copy:** Several labels in `ReportEmergencyPage.tsx`, `ReportsPage.tsx`, `ResourcesPage.tsx`, and `MapPage.tsx` bypass `i18n`.
11. **`[LOW/MEDIUM]` Unsplit `1,118.58 kB` Bundle & Unescaped Leaflet Popup HTML (`MapPage.tsx:184`).**

---

## 11. Required Corrective Actions

1. **Decide Free-Tier Hosting Target:** Prefer **Firebase Hosting Spark (`firebase.json`)** for NGO/organizational operation (`৳0`, zero commercial restriction), or confirm personal/non-commercial eligibility if using Vercel Hobby.
2. **Fix Frontend Bugs Before Production Push:**
   - Gate `<DemoBanner />` and `coordinator.demoNotice` behind an explicit `VITE_DEMO_MODE === "true"` flag.
   - Add `onError` handling to `MapPage.tsx`'s `subscribeToPublicCases(...)` call and remove/hide broken `/track?token=` links when `trackingToken` is empty.
   - Escape popup text in `MapPage.tsx` and move residual English literals + `track.subtitle` into `bn.json` / `en.json`.
   - Add `.limit(50)` / cursor pagination to unbounded Firestore subscriptions and lazy-load Leaflet/routes (`React.lazy`).
3. **Commit & Sync GitHub (When Authorized):** Commit verified changes (`frontend/`, `workers/`, `firestore.rules`, `firestore.indexes.json`) and push to `realutsha/ResQNet`.
4. **Configure Hosting Env Vars & Authorized Domains:** Set `VITE_FIREBASE_*` for `resqnet-ce2e5` (`VITE_USE_FIREBASE_EMULATORS=false`, optional `VITE_AI_PROXY_URL`), and add the production domain to Firebase Console → Authentication → Authorized Domains.
5. **Execute Live Smoke Test After Deploy:** Verify `/` KPIs, `/report` → `/track`, `/login` Google Sign-In, `/coordinator` fail-closed guard, mobile viewport (`375px`), and `bn`/`en` toggle against the live HTTPS URL.

---

## 12. Final Verdict: **`FAIL`**

While the local frontend codebase passes TypeScript, ESLint, `design-lint`, `162/162` MVP checks, `185/185` Vitest unit/static tests, and `vite build` with zero leaked secrets, **existing Vercel production deployment verification FAILS** because: (1) no live Vercel deployment exists or is linked, (2) GitHub `realutsha/ResQNet` `HEAD` (`6fa7a55`) is missing the entire live Firebase and AI implementation, (3) production `VITE_FIREBASE_*` environment variables are unprovisioned, and (4) `AppShell`/`CoordinatorDashboardPage` display unconditional demo-storage warnings while `MapPage` lacks error handling and emits empty `/track?token=` links.
