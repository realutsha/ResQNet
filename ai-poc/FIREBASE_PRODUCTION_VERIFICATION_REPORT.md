# ResQNet — Firebase Production Verification Report (Task 2)

**Audit Date:** November 30, 2026  
**Target Firebase Project:** `resqnet-ce2e5` *(local emulator default in `.firebaserc`: `demo-resqnet`)*  
**Auditor Role:** Senior Firebase Backend Engineer & Security Auditor  
**Repository State:** Source code untouched (`frontend/`, `workers/analyze/`, `firestore.rules`, `firestore.indexes.json` unmodified; production `npm.cmd run build` re-executed locally)  
**Final Verdict:** **`CONDITIONAL PASS`** *(Local TypeScript, lint, design-lint, 162/162 MVP assertions, 184/184 Vitest unit/static tests, and production bundle compilation PASS; live Firestore Emulator execution was BLOCKED inside the restricted sandbox, and live `resqnet-ce2e5` production Firebase authentication/Firestore behavior remains UNVERIFIED.)*

---

## 1. Executive Summary

This report documents an independent backend and security verification of ResQNet's Firebase Spark architecture against the actual repository, live command execution on November 30, 2026, and prior verification reports (`PROGRESS.md`, `docs/PRODUCTION_READINESS.md`, `ai-poc/PHASE2_2_VERIFICATION_REPORT.md`, `ai-poc/PHASE2_4_FINAL_AUDIT_REPORT.md`, `ai-poc/PHASE2_5_FINAL_READINESS_REPORT.md`, and `ai-poc/FINAL_PRODUCTION_LAUNCH_REPORT.md`).

### Key Verification Distinction: Local vs. Production
- **Verified Locally (Executed Nov 30, 2026):** Frontend & Worker strict TypeScript (`0` errors), ESLint (`0` errors, `0` warnings), `design-lint` (`0` violations), `verify-mvp.mjs` (`162/162` assertions), `test:rules` (`60/60` static fallback assertions), full Vitest suite (`14/14` files, `184/184` tests), and `tsc && vite build` (`10.19s`, exit `0`).
- **Blocked / Not Executed:** Live Firestore Emulator (`firebase.cmd emulators:exec --only firestore` timed out binding port `4400` in the restricted terminal sandbox), and live Firebase Console/CLI inspection of `resqnet-ce2e5` (`firebase.cmd projects:list` failed due to unauthenticated CLI and offline sandbox).
- **Important Code & Security Findings:**
  1. **No production `.env` exists locally:** Building `frontend/` without production `VITE_FIREBASE_*` environment variables produces a bundle that intentionally halts at `<FirebaseConfigError />` at runtime.
  2. **Emulator test coverage gap (`rules.test.ts`):** Only Scenarios 1–24 and 26–30 (29 tests) execute live `@firebase/rules-unit-testing` assertions when the emulator is running; Scenarios 31–60 (30 tests covering `cases`, `public_cases`, `public_tracking`, `resources`, `audit_logs`) **always** run static `rulesContent.toContain(...)` substring checks.
  3. **Three Firestore Rules hardening gaps** identified in `firestore.rules` (unauthenticated `cases/{id}/events` create allowance, missing `token.size() == 24` / `status == 'SUBMITTED'` check in `isValidPublicTracking`, and missing `originalMessage` immutability / server-side `reason` enforcement in `isValidCaseUpdate`).
  4. **Host memory pressure:** System reported `7.12 GB` total RAM with only **`0.24 GB` (`~246 MB`)** free physical memory at audit time, creating a memory-pressure risk for running the JVM Firestore Emulator alongside Vite/Vitest.

---

## 2. Configuration Audit

### 2.1 Firebase Project ID (`resqnet-ce2e5` vs. `demo-resqnet`)

| File | Configured Project ID | Purpose & Audit Finding |
| :--- | :--- | :--- |
| `.firebaserc` | `"default": "demo-resqnet"` | Intentionally points default CLI target to `demo-*` for local emulator safety. **Mismatch:** Deploying to production requires explicit `--project resqnet-ce2e5` (or updating `.firebaserc`). |
| `frontend/.env.example` | `VITE_FIREBASE_PROJECT_ID=demo-resqnet` | Dev/emulator template with `VITE_USE_FIREBASE_EMULATORS=true`. |
| `.env.example` (root) | `VITE_FIREBASE_PROJECT_ID=demo-resqnet` | Dev/emulator root template. |
| `workers/analyze/wrangler.toml` | `FIREBASE_PROJECT_ID = "resqnet-ce2e5"` | Targets `resqnet-ce2e5` for JWT `iss`/`aud` and Firestore REST `/users/{uid}` lookups. |
| `workers/analyze/src/index.ts` | Fallback `"resqnet-ce2e5"` | Matches `wrangler.toml`. |
| `.env`, `frontend/.env*` | **None present** | Verified via filesystem check (`Test-Path` = `False` for `.env`, `frontend/.env`, `frontend/.env.local`, `frontend/.env.production`). |

### 2.2 Firebase Authentication Configuration
- **Client SDK (`frontend/src/shared/services/authService.ts`):** Uses `GoogleAuthProvider` (`prompt: "select_account"`) with `signInWithPopup` and automatic `signInWithRedirect` fallback on `auth/popup-blocked`. `AuthContext.tsx` calls `authService.handleRedirectResult()` on startup and subscribes via `onAuthStateChanged`.
- **Production Console State (`resqnet-ce2e5`):** **UNVERIFIED** — CLI is unauthenticated (`firebase.cmd projects:list` returned `Failed to authenticate, have you run firebase login?`) and sandbox has no network access to inspect whether Google Sign-In and production authorized domains are enabled on `resqnet-ce2e5`.
- **Spec Divergence Noted:** `AGENTS.md` and `docs/SPEC.md` originally specified Email/Password auth; the actual implementation uses Google Sign-In exclusively.

### 2.3 Cloud Firestore Database & Indexes Configuration
- **Root Config (`firebase.json`):** Single default database rules (`firestore.rules`) and indexes (`firestore.indexes.json`), Hosting (`public: "frontend/dist"`, SPA rewrite `** -> /index.html`), and Emulators (`auth: 9099`, `firestore: 8080`, `hosting: 5000`, `ui: 4000`, `singleProjectMode: true`).
- **Composite Indexes (`firestore.indexes.json`):** **8 indexes defined**:
  - `cases`: `(status ASC, createdAt DESC)`, `(priority ASC, createdAt DESC)`, `(disasterType ASC, createdAt DESC)`, `(reporterUid ASC, createdAt DESC)`
  - `public_cases`: `(status ASC, createdAt DESC)`, `(priority ASC, createdAt DESC)`, `(disasterType ASC, createdAt DESC)`
  - `resources`: `(category ASC, status ASC)`
- **Index Coverage Audit vs. Queries:**
  - Active queries in `caseService.ts` and `resourceService.ts` filter by single fields (`status`, `priority`, `disasterType`, `reporterUid`, `category`) + `orderBy("createdAt", "desc")`.
  - **Minor Gap:** `resourceService.getResources({ category, status })` combines `category` + `status` + `orderBy("createdAt", "desc")`, whereas the 8th index in `firestore.indexes.json` only indexes `(category ASC, status ASC)` without `createdAt DESC`. If a caller passes both `category` and `status` filters simultaneously, Firestore will require a 3-field composite index `(category ASC, status ASC, createdAt DESC)`.
  - **Live Database State (`resqnet-ce2e5`):** **UNVERIFIED** (whether the default Firestore database exists in `asia-south1`, whether `firestore.rules` or `firestore.indexes.json` are deployed, and whether billing is disabled).

### 2.4 Frontend Firebase SDK Initialization (`frontend/src/shared/api/firebase.ts`)
- **Singleton App & Auth:** Guarded via `getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()` and `getAuth(app)`.
- **Offline Persistence:** `initializeFirestore` configures `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` with safe fallback to `memoryLocalCache()`.
- **Emulator Safety Guard (`validateEmulatorConnection`):** Enforces 4 invariants: `!isProd`, `isDev`, `VITE_USE_FIREBASE_EMULATORS === "true"`, `projectId.startsWith("demo-")`, and `!alreadyConnected`.
- **Production Config Guard (`buildConfig`):**
  - In `DEV`: falls back to `demo-api-key`, `demo-resqnet.firebaseapp.com`, `demo-resqnet`.
  - In `PROD`: strictly requires `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, and `VITE_FIREBASE_PROJECT_ID`; otherwise populates `firebaseConfigError` and `App.tsx` renders `<FirebaseConfigError />` without falling back to demo data.

### 2.5 Production Environment Variables Audit
- **Frontend Required (`PROD`):** `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`.
- **Frontend Recommended / Optional:** `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_USE_FIREBASE_EMULATORS="false"`, `VITE_MAP_TILE_URL`, `VITE_AI_PROXY_URL`.
- **Emulator Host Overrides (Dev only):** `VITE_FIREBASE_AUTH_EMULATOR_HOST`, `VITE_FIREBASE_FIRESTORE_EMULATOR_HOST`, `VITE_FIREBASE_FIRESTORE_EMULATOR_PORT`.
- **Security Check:** Zero private keys, service-account credentials, or `GEMINI_API_KEY` values exist in `frontend/` or `VITE_*` variables.

---

## 3. Authentication Testing Results

| Capability | Verification Method | Result | Scope & Evidence |
| :--- | :--- | :---: | :--- |
| **Google Sign-In & Error Mapping** | Unit test (`authService.test.ts` — 9 tests) + code inspection | **PASS (Local Unit)** | Verifies `mapAuthError` (`popup-closed-by-user`, `popup-blocked`, `cancelled-popup-request`, `unauthorized-domain`), `getCurrentUser`, `subscribeToAuthChanges`, singleton `app`/`auth`, and demo isolation. Does **not** perform real OAuth flow. |
| **User Profile Creation & Default `citizen` Role** | Unit test (`userProfileService.test.ts` — 13 tests) + code inspection | **PASS (Local Unit)** | Verifies invalid UID rejection, null user rejection, `permission-denied`/`unavailable` mapping, zero client role-mutation methods, and `role === "citizen"` / existing `"coordinator"` preservation logic. `runTransaction` against live Firestore is mocked/unexecuted. |
| **Coordinator Role Handling** | Unit test (`routeProtection.test.ts` — 15 tests) + `roleService.ts` | **PASS (Local Unit)** | Verifies all 4 fail-closed invariants (`user.uid` present, `profile` non-null, `user.uid === profile.uid`, `profile.role === "coordinator"`), rejecting `"admin"`, `null`, UID mismatch, and `localStorage` tampering. |
| **Protected Routes (`RequireAuth`, `RequireCoordinator`)** | Static & invariant checks (`verify-mvp.mjs` §13) + `connectedPages.test.tsx` | **PASS (Local Static/Mocked)** | Redirects unauthenticated visitors to `/login` (preserving `state.from`) and non-coordinators to `/access-denied`; renders `role="status"` spinner while `loading || profileLoading`. |
| **Session Persistence & Live Google OAuth (`resqnet-ce2e5`)** | Live browser / Firebase Auth | **UNVERIFIED (Not Executed)** | Requires deployed or local dev build connected to live `resqnet-ce2e5` with Google provider enabled and `localhost`/hosting domain authorized. |

---

## 4. Firestore Testing Results

| Capability | Verification Method | Result | Scope & Evidence |
| :--- | :--- | :---: | :--- |
| **Emergency Case Creation (`createCase`)** | Code inspection + `caseService.test.ts` (17 tests) + `connectedPages.test.tsx` | **PASS (Local Unit/Mocked)** | Atomic `writeBatch` writes `/cases/{id}`, `/public_cases/{id}`, `/public_tracking/{token}`, and `/cases/{id}/events/{eventId}`, awaiting `batch.commit()` before returning `reference` + 24-char `trackingToken`. Tests validate 10-state `VALID_STATUS_TRANSITIONS` and error mapping; live Firestore batch write not executed. |
| **Dashboard Statistics (`dashboardService`)** | `dashboardService.test.ts` (5 tests) + `connectedPages.test.tsx` | **PASS (Local Unit/Mocked)** | `calculateDashboardStats([], [])` strictly returns `0` for all 11 metrics; aggregates active, critical, resolved, pending verification, and resource counts; subscribes to `/public_cases` and `/resources` (zero PII). |
| **Resource Management (`resourceService`)** | `resourceService.test.ts` (12 tests) + `connectedPages.test.tsx` | **PASS (Local Unit/Mocked)** | Validates non-empty name, `quantityTotal >= 0`, `0 <= quantityCommitted <= quantityTotal`, empty ID rejections, and `permission-denied`/`unavailable`/`not-found` mapping. Live Firestore CRUD not executed. |
| **Data Validation & Separation** | `ReportEmergencyPage.tsx` + `caseService.ts` + `firestore.rules` | **PASS (Local Static)** | Client validates BD phone (`^01[3-9]\d{8}$`) and BD bounds (`lat 20–27`, `lng 88–93`); `/public_cases` and `/public_tracking` exclude `contact`, `medical_details`, and `address_text`. |
| **Live Read/Write Permissions & Citizen/Coordinator Separation** | Live Firestore / Emulator | **BLOCKED / UNVERIFIED** | Emulator port `4400` timed out in sandbox; live `resqnet-ce2e5` not connected. |

### Observed Implementation Caveats in Firestore Services
1. **Unbounded Subscriptions (`Spark Quota Risk`):** `dashboardService.subscribeToDashboardStats`, `ReportsPage.tsx` (coordinator/citizen/public listeners), `MapPage.tsx`, and `ResourcesPage.tsx` attach `onSnapshot` listeners without `.limit()`. Only `DashboardPage.tsx` recent incidents pass `{ limit: 5 }`.
2. **Hardcoded Resource Coordinates:** `ResourcesPage.tsx:100-103` hardcodes `lat: 24.8949`, `lng: 91.8687`, `geohash: "wh6"` for newly created resources.
3. **Audit Log Email Blank:** `caseService.ts` writes `actorEmail: ""` in `audit_logs` records.
4. **Unconditional Demo Banners:** `AppShell.tsx` renders `<DemoBanner />` (`show = true`) and `CoordinatorDashboardPage.tsx` renders `coordinator.demoNotice` even when connected to live Firestore.

---

## 5. Security Verification (`firestore.rules` & `workers/analyze`)

### 5.1 Security Rules Audit Findings (`firestore.rules`, 373 lines)
- **Strong Protections Verified:**
  - `users/{uid}`: `allow read: if isOwner(uid); allow create: if isOwner(uid) && isValidNewCitizenProfile(uid); allow update, delete: if false;` — enforces `role == 'citizen'`, `hasAll`/`hasOnly` 7 fields, and strict `createdAt == request.time && updatedAt == request.time`.
  - `cases/{caseId}`: Coordinator reads all; authenticated citizen reads own (`reporterUid == request.auth.uid`); unauthenticated/citizen create validated via `isValidNewCase`; `delete: if false`; `isValidCaseUpdate()` validates immutable `id`, `reference`, `clientSubmissionId`, `trackingToken`, `reporterUid`, `createdAt`, `updatedAt == request.time`, and 10-state `isValidStatusTransition`.
  - `public_tracking/{trackingToken}`: `allow get: if true; allow list: if false;` prevents collection enumeration/scraping; `delete: if false`.
  - `resources/{resourceId}`: Public read; coordinator-only create/update/delete enforcing `0 <= quantityCommitted <= quantityTotal`.
  - `audit_logs/{logId}`: Coordinator read/create enforcing `actorId == request.auth.uid` and `timestamp == request.time`; `update, delete: if false`.
  - Catch-all: `match /{document=**} { allow read, write: if false; }`.

- **Security Hardening Gaps Identified in `firestore.rules`:**
  1. **[MEDIUM] `cases/{caseId}/events/{eventId}` Create Rule Too Permissive (Line 317):**  
     `allow create: if isCoordinator() || (isValidCaseStatus(request.resource.data.toState) && isServerTimestamp(request.resource.data.timestamp));`  
     An unauthenticated or malicious client could create spurious events with arbitrary `toState` (e.g., `VERIFIED`, `CLOSED`) on an existing `caseId` (should restrict non-coordinators to `request.resource.data.toState == 'SUBMITTED' && request.resource.data.fromState == ''` when creating the initial case).
  2. **[MEDIUM] `isValidPublicTracking(token)` Missing Token Length & Initial Status Validation (Lines 183–194):**  
     `token` parameter is accepted but unused (`token.size() == 24` is not checked), and initial `data.status == 'SUBMITTED'` is not enforced on public creation.
  3. **[LOW/MEDIUM] `isValidCaseUpdate()` Missing `originalMessage` Immutability & Server-Side `reason` Enforcement (Lines 162–179):**  
     `after.originalMessage == before.originalMessage` and `after.isDemo == before.isDemo` are not explicitly asserted in rules, `isValidVerification(after.verification)` is not checked, and mandatory `reason` for `CLOSED`/`CANCELLED`/`REOPENED` or priority overrides is enforced only in `caseService.ts`.

### 5.2 AI Edge Proxy Security (`workers/analyze/` & `frontend/tests/workerProxy.test.ts`)
- `workerProxy.test.ts`: **19/19 PASS** (real WebCrypto RS256 signature verification, `iss`/`aud`/`exp`/`iat`/`auth_time`/`sub` checks, Firestore REST `role == 'coordinator'` check, ASCII + Bangla digit `০-৯` PII redaction, `422` refusal on uncertain PII, prompt-injection stripping, strict 8-key schema guard, `429`/`503`/`504` fallback, and surge rate-limit tests).
- `aiAdvisoryIntegration.test.tsx`: **4/4 PASS** (hides `<AiAdvisoryPanel />` from citizens, omits `contact`/`medical_details`/`address_text`, falls back gracefully).

---

## 6. Emulator Verification

### 6.1 Host Prerequisites Inspection (No Software Installed / No Settings Changed)

| Prerequisite | Inspected Command / Path | Observed Status |
| :--- | :--- | :--- |
| **Java Runtime** | `java -version` | **`openjdk version "21.0.13.1" 2026-11-17 LTS`** (Temurin 21, 64-bit Server VM) — **Satisfied** |
| **Firebase CLI** | `firebase.cmd --version` | **`15.37.0`** (also `firebase-tools ^13.12.0` in `frontend/devDependencies`) — **Satisfied** *(Note: `firebase.ps1` blocked by PowerShell ExecutionPolicy; must use `firebase.cmd`)* |
| **Firestore Emulator Binary** | `%USERPROFILE%\.cache\firebase\emulators\` | `cloud-firestore-emulator-v1.22.0.jar` (`136,707,194` bytes) — **Present (Cached)** |
| **Emulator Configuration** | `firebase.json` | Auth `9099`, Firestore `8080`, Hosting `5000`, UI `4000`, `singleProjectMode: true` — **Configured** |
| **Available System Memory** | Node `os.totalmem()` / `os.freemem()` | `TotalRAM = 7.12 GB`, **`FreeRAM = 0.24 GB`** — **Constrained** *(JVM + Vite + Vitest risk OOM/thrashing unless background memory is freed)* |

### 6.2 Emulator Execution Attempt & Blocker
- **Executed Command:**  
  `firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"` *(with `XDG_CONFIG_HOME` directed to agent scratch because sandbox blocks `%USERPROFILE%\.config`)*
- **Observed Result:** **BLOCKED — Exit Code `1`**  
  `Error: TIMEOUT: Port 4400 on 127.0.0.1 was not active within 60000ms`
- **Root Cause:** The restricted execution sandbox blocks localhost port binding (`127.0.0.1:4400` Emulator Hub), preventing the Firestore Emulator daemon from listening.
- **Safe Resolution Plan (Outside Sandbox):**
  1. Close memory-heavy desktop processes so at least `1.5–2.0 GB` physical RAM is free (`FreeRAM` was `0.24 GB`).
  2. Open a standard Windows Command Prompt or PowerShell window outside the sandbox and run from `E:\ResQqnet`:
     ```cmd
     firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"
     ```
  3. Confirm Scenarios 1–24 and 26–30 execute against `localhost:8080` (`testEnv !== null`), and expand Scenarios 31–60 to live `@firebase/rules-unit-testing` assertions.

---

## 7. Build & Regression Testing Results (Executed November 30, 2026)

| Check / Command | Fresh Result (Nov 30, 2026) | Comparison vs. Prior Reports | Notes / Scope |
| :--- | :---: | :--- | :--- |
| `cd frontend && npm.cmd run typecheck` | **PASS** (exit `0`, `0` errors) | Matches prior PASS | Strict TS (`noEmit`) on `frontend/`. |
| `.\frontend\node_modules\.bin\tsc.cmd -p workers\analyze\tsconfig.json --noEmit` | **PASS** (exit `0`, `0` errors) | Matches prior PASS | Strict TS on Cloudflare Worker. |
| `cd frontend && npm.cmd run lint` | **PASS** (exit `0`, `0` errors, `0` warnings) | Matches prior PASS | ESLint (`--max-warnings 0`). |
| `cd frontend && npm.cmd run design-lint` | **PASS** (exit `0`, `0` violations) | Matches prior PASS | `scripts/design-lint.mjs` across `frontend/src/`. |
| `cd frontend && node scripts/verify-mvp.mjs` | **PASS** (exit `0`, **`162/162` passed**) | Matches prior `162/162` PASS | Static + localStorage + i18n + rules/guard invariant checks. |
| `cd frontend && npm.cmd run test:rules` | **PASS** (exit `0`, **`60/60` passed**, `3.71s`) | Expanded from Step 3D.1's `30/30` to `60/60` | **All 60 ran in static `toContain` fallback** (`testEnv = null`). Scenarios 31–60 are always static string checks even when emulator runs. |
| `cd frontend && npm.cmd test` | **PASS** (exit `0`, **`14/14` files, `184/184` tests**, `13.42s`) | Matches prior `184/184` PASS | Unit/integration tests use mocked Firestore/Auth/fetch; `connectedPages` logs offline DNS warnings for unmocked Firestore init. |
| `cd frontend && npm.cmd run build` | **PASS** (exit `0`, **`10.19s`**) | Prior report: `4.53s`–`4.84s` (slower due to `0.24 GB` free RAM) | `dist/index.html` (`0.66 kB`), `index-CMRzDWck.css` (`37.54 kB`), `index-0YG-RbEl.js` (`1,118.58 kB` / `295.70 kB` gzip). Chunk `>500 kB` warning; built without prod `.env` (triggers `<FirebaseConfigError />` unless prod env vars set). |

---

## 8. Failed Tests & Blockers

1. **BLOCKED — Live Firestore Emulator Execution (`firebase.cmd emulators:exec`):** Exit code `1` (`TIMEOUT: Port 4400 on 127.0.0.1 was not active within 60000ms`) due to sandbox localhost port restriction.
2. **BLOCKED / UNVERIFIED — Live `resqnet-ce2e5` Firebase Verification:** `firebase.cmd projects:list` failed (`Failed to authenticate, have you run firebase login?`) and sandbox blocks external network; live Google Auth, live Firestore collections/rules/indexes, and deployed URLs are unverified.
3. **CRITICAL COVERAGE GAP — `rules.test.ts` Scenarios 31–60:** 30 of the 60 rules tests (`cases`, `public_cases`, `public_tracking`, `resources`, `audit_logs`) do not invoke `testEnv` (`assertSucceeds`/`assertFails`) and only assert string substrings in `firestore.rules`.
4. **ENVIRONMENT RISK — Low Free Physical Memory (`0.24 GB` free of `7.12 GB`):** Risk of JVM / Vite memory pressure during local emulator + browser testing.

---

## 9. Required Corrective Actions

### P0 — Required Before Live Production Rules / Hosting Deployment
1. **Run Live Firestore Emulator Suite Outside Sandbox:** Free at least `1.5 GB` RAM and execute `firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"` on a standard host or CI runner.
2. **Upgrade `rules.test.ts` Scenarios 31–60 to Live Emulator Assertions:** Replace `expect(rulesContent).toContain(...)` with real `@firebase/rules-unit-testing` `assertSucceeds`/`assertFails` operations across `cases`, `cases/events`, `public_cases`, `public_tracking`, `resources`, and `audit_logs`.
3. **Harden `firestore.rules` Identified Gaps:**
   - Restrict non-coordinator writes on `cases/{caseId}/events/{eventId}` to initial `toState == 'SUBMITTED' && fromState == ''`.
   - Enforce `token.size() == 24` and `data.status == 'SUBMITTED'` in `isValidPublicTracking(token)`.
   - Enforce `after.originalMessage == before.originalMessage` and `isValidVerification(after.verification)` in `isValidCaseUpdate()`.
4. **Provision Production Environment Variables for `resqnet-ce2e5`:** Set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID=resqnet-ce2e5`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, and `VITE_USE_FIREBASE_EMULATORS=false` in CI/Hosting build environment (never commit `.env` with secrets).

### P1 — Spark Free-Tier & UI Hygiene Hardening
5. **Bound Firestore Queries (`limit(50)` + Pagination):** Add `.limit()` / `startAfter` cursors to `ReportsPage.tsx`, `MapPage.tsx`, `ResourcesPage.tsx`, and `dashboardService.ts` to protect the `50,000` reads/day Spark quota; add `(category ASC, status ASC, createdAt DESC)` index to `firestore.indexes.json` if filtered queries combine `category`, `status`, and `orderBy("createdAt", "desc")`.
6. **Gate Demo Banners:** Conditionally render `<DemoBanner />` (`AppShell.tsx`) and `coordinator.demoNotice` (`CoordinatorDashboardPage.tsx`) only when an explicit demo flag is active.

### P2 — Production Verification Checklist (Post-Deploy)
7. Authenticate `firebase.cmd login`, deploy rules/indexes/hosting to `resqnet-ce2e5`, enable Google Sign-In + authorized domains in Firebase Console, and execute end-to-end live verification (anonymous report -> 24-char tracking -> citizen login -> Console promotion -> coordinator triage -> `audit_logs`).

---

## 10. Final Verdict: **`CONDITIONAL PASS`**

- **Local Engineering & Build Readiness:** **PASS** (`typecheck`, worker `tsc`, `eslint`, `design-lint`, `162/162` MVP checks, `184/184` Vitest unit/static tests, and `vite build` all passed cleanly on November 30, 2026).
- **Live Firebase & Emulator Rules Enforcement:** **UNVERIFIED / CONDITIONAL** — Production `resqnet-ce2e5` is not deployed or accessible from this offline/unauthenticated sandbox, live Firestore Emulator port binding (`4400`) timed out in the sandbox, and `rules.test.ts` Scenarios 31–60 require live emulator assertions plus the 3 `firestore.rules` fixes listed above before production sign-off.
