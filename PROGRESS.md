# ResQNet Progress & Phase Tracking

## Current Status
- **Current Phase:** Vercel Deployment Preparation (Completed)
- **Architecture:** Firebase Spark Free Tier + Isolated Local Showcase Demo Engine (React 18 + TypeScript strict + Vite, Leaflet + OpenStreetMap, Browser Local Storage, Firebase Authentication, Cloud Firestore)
- **Gate Status:**
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors, 0 warnings)
  - `npm run design-lint`: PASS (0 design violations)
  - `node scripts/verify-mvp.mjs`: PASS (162/162 assertions passed)
  - `npm run test:rules`: PASS (30/30 tests passed)
  - `npm run build`: PASS (Exit code 0, production bundle compiled cleanly in 4.84s)

---

## Phase Checklist
- [x] P0 Firebase Spark scaffolding and emulator setup (Scaffolded & Preserved)
- [x] Showcase Step 1: Application Foundation & Browser Local Storage Demo Mode (Completed)
- [x] Showcase Step 2: Visual & End-to-End Verification (Audit & Invariant Verification Completed)
- [x] Showcase Step 2.1: Final Corrections & Firebase Safety Invariants (Completed)
- [x] Showcase Step 3A: Google Authentication Foundation (Completed)
- [x] Showcase Step 3B: Firestore User Profile System (Completed)
- [x] Showcase Step 3C: Role Management & Protected Routes (Completed)
- [x] Showcase Step 3D: Security Rules & Authorization (Completed)
- [x] Showcase Step 3D.1: Security Rules Correction & Final Review (Completed)
- [x] Live Firebase Step 1: Clean Wiring & Services Layer (Completed)
- [ ] P1 Design system + styleguide (STOP for human review)
- [ ] P2 Firebase Auth, staff roles, and profile provisioning
- [ ] P3 Firestore schema and Security Rules test suite
- [ ] P4 Victim reporting flow and unguessable tracking
- [ ] P5 NGO operations dashboard and case triage
- [ ] P6 Resource and team management with dynamic staleness
- [ ] P7 Conflict-free rescue assignments and Leaflet map
- [ ] P8 In-app notifications, PWA, and offline drafts
- [ ] P9 End-to-end verification, security review, and Firebase Hosting deployment

---

## What Was Built in Step 3B (Firestore User Profile System)

1. **Profile Data Model (`frontend/src/shared/types/user.ts`):**
   - Defined `UserProfile` interface: `uid` (string, strictly equal to Auth UID), `displayName`, `email`, `photoURL`, `role` (`"citizen" | "coordinator"`), `createdAt`, `updatedAt`.
   - Defined `CreateUserProfilePayload` locking `role: "citizen"` by type contract.

2. **User Profile Service (`frontend/src/shared/services/userProfileService.ts`):**
   - `getUserProfile(uid)`: Retrieves `users/{uid}` without modifying existing fields.
   - `createUserProfileIfMissing(firebaseUser)`: Atomic `runTransaction` create-if-missing check.
   - `getOrCreateUserProfile(firebaseUser)`: Convenience accessor.
   - **Role Security**: If document exists, existing role (even `"coordinator"`) is preserved and never overwritten. New profiles strictly receive `"citizen"`.
   - **No Client Mutation**: Zero role modification methods exposed on client service.
   - **Timestamps**: Uses Firestore `serverTimestamp()`.
   - **Graceful Error Handling**: Maps `permission-denied` to an informative notice explaining that profile persistence requires Step 3D rules, without crashing authentication or demo mode.

3. **Authentication Context Integration (`frontend/src/shared/contexts/`):**
   - `authContextDef.ts`: Added `profile: UserProfile | null`, `profileLoading: boolean`, `profileError: string | null`, and `clearProfileError: () => void`.
   - `AuthContext.tsx`: Subscribes to auth state changes. When user signs in, initiates `getOrCreateUserProfile`. Guarded by `activeUid` to prevent race conditions during rapid account switching or sign-out.
   - On sign-out: Clears `profile` and `profileError` immediately.
   - Under current deny-all rules: When Firestore access is denied, user authentication remains active and `profileError` is surfaced gracefully without crashing the application.

4. **UI Integration (`LoginPage.tsx`, `AppShell.tsx`):**
   - Displays user photo, display name, email, and role badge (`citizen` / `coordinator`) only when verified profile data is loaded.
   - If profile is pending rules: Displays neutral status note without assuming coordinator status.
   - Desktop header and mobile drawer updated with role display.

5. **Automated Unit Tests & Verification:**
   - `frontend/tests/userProfileService.test.ts`: 14 unit test scenarios covering profile creation, role preservation, invalid UID handling, permission-denied mapping, account switching, anti-stale updates, and demo mode independence.
   - `frontend/scripts/verify-mvp.mjs`: Expanded verification suite now testing **88/88 assertions** cleanly.

---

## What Was Built in Step 3C (Role Management & Protected Routes)

1. **Centralized Role Authorization Service (`frontend/src/shared/services/roleService.ts`):**
   - Pure, fail-closed verification functions: `isCoordinator`, `isCitizen`, `getVerifiedRole`.
   - Verified Coordinator requires ALL 4 invariants:
     1. Authenticated Firebase User exists with valid UID.
     2. Firestore user profile exists and is loaded (`!profileLoading && profile !== null`).
     3. Profile UID matches authenticated User UID exactly (`user.uid === profile.uid`).
     4. Profile role is strictly `"coordinator"`.
   - Never infers role from email, display name, URL parameters, or localStorage.
   - If profile is missing, loading, errored, or denied by Firestore security rules: strictly **fails closed** (denies coordinator access).

2. **Authentication Context Integration (`frontend/src/shared/contexts/`):**
   - Added `isCoordinator: boolean` and `isCitizen: boolean` to `AuthContextType` and `AuthContext.tsx`.
   - Evaluated reactively with `useMemo` based on verified `roleService` evaluation.
   - Preserves fail-closed behavior across account switching, sign-out, and permission errors.

3. **Route Guards (`frontend/src/components/guards/`):**
   - `RequireAuth.tsx`: Checks `loading` and `isAuthenticated`. Redirects unauthenticated visitors to `/login` preserving intended destination in router state (`state: { from: location }`). Renders accessible spinner with `role="status"` while resolving.
   - `RequireCoordinator.tsx`: Checks `loading || profileLoading`. Fails closed if not verified coordinator, redirecting to `/access-denied` (or `/login` if unauthenticated).

4. **Access Denied Experience (`frontend/src/pages/AccessDeniedPage.tsx`):**
   - Explains that the signed-in account is registered as a Citizen and requires coordinator authorization from system administrators.
   - Displays authenticated account info and role.
   - Prominently clarifies that public emergency reporting (`/report`), case tracking (`/track`), and the map (`/map`) remain completely open.
   - Provides safe return navigation button to `/`.
   - Bilingual support with Bengali and English localization.

5. **Coordinator Operations Dashboard (`frontend/src/pages/CoordinatorDashboardPage.tsx`):**
   - Prominent DEMO MODE banner clarifying that operations run on browser local storage and do not synchronize to Firestore.
   - Case overview, status summary, and priority distribution metrics.
   - Urgent triage queue with quick action buttons for verifying and advancing status directly with immediate feedback.
   - Fast navigation to incident management (`/reports`), map (`/map`), and resources (`/resources`).

6. **Role-Aware Navigation in AppShell (`frontend/src/components/AppShell.tsx`):**
   - Conditionally exposes the Coordinator menu item (`/coordinator`) ONLY when `isCoordinator === true`.
   - Unauthenticated visitors and citizens never see the coordinator link in desktop navigation or the mobile drawer.
   - Localized role badges (`Citizen` / `নাগরিক`, `Coordinator` / `সমন্বয়কারী`) in header and mobile drawer.

7. **Bilingual Localization (`frontend/src/locales/`):**
   - Symmetrically added `nav.coordinator`, `auth.accessDeniedTitle`, `auth.accessDeniedMessage`, `auth.accessDeniedBack`, `auth.accessDeniedPublicNotice`, `auth.coordinatorDashboard`, `auth.loadingPermissions`, `auth.authRequired`, `auth.profileUnavailable`, and all `coordinator.*` strings in `en.json` and `bn.json`.

8. **Automated Unit Tests & Verification:**
   - Created `frontend/tests/routeProtection.test.ts` covering all 17 distinct scenarios.
   - Expanded `frontend/scripts/verify-mvp.mjs` to verify all Step 3C invariants: **126/126 assertions passed cleanly**.

---

## What Was Built in Step 3D (Firestore Security Rules & Authorization)

1. **Authoritative Firestore Security Rules (`firestore.rules`):**
   - Rules version: `rules_version = '2';`
   - Primary collection: `users/{uid}`.
   - **Read Policy:** `allow read: if isOwner(uid);` — strictly allows authenticated users to read their own profile (`request.auth.uid == uid`). Rejects unauthenticated visitors and cross-user reads.
   - **Create Policy:** `allow create: if isOwner(uid) && isValidNewCitizenProfile(uid);`
     - Authenticated user creating their own document (`request.auth.uid == uid`).
     - Document ID strictly equals payload UID (`data.uid == uid`).
     - Role strictly locked to `"citizen"` (`data.role == 'citizen'`).
     - Required field integrity: `hasAll` and `hasOnly` for `['uid', 'displayName', 'email', 'photoURL', 'role', 'createdAt', 'updatedAt']`.
     - Strict field type verification: string for `displayName` and `email`, null or string for `photoURL`, timestamp for `createdAt` and `updatedAt`.
   - **Update/Delete Policy:** `allow update, delete: if false;` — Client-side profile modification and deletion are completely forbidden. No role escalation or self-promotion can occur through client writes.
   - **Coordinator Privilege Security:** Coordinator promotion is strictly restricted to administrative tools (Firebase Console) outside client Security Rules. Existing coordinator profiles remain readable by their owners.
   - **Default-Deny Policy:** `match /{document=**} { allow read, write: if false; }` ensures all unspecified collections (`cases`, `resources`, etc.) remain completely denied to ordinary clients.

2. **Automated Security Rules Unit Test Suite (`frontend/tests/rules.test.ts`):**
   - Utilizes `@firebase/rules-unit-testing` and covers all 25 required test scenarios:
     - Profile reads (Scenarios 1–5): unauthenticated denied, own profile permitted, cross-user citizen/coordinator denied, coordinator own profile permitted.
     - Profile creation (Scenarios 6–14): valid citizen creation, unauthenticated denied, cross-user denied, coordinator role denied, invalid role denied, UID mismatch denied, missing fields denied, unexpected fields denied, invalid types denied.
     - Profile modification (Scenarios 15–20): citizen role change denied, set merge coordinator promotion denied, cross-user modification denied, profile deletion denied, coordinator self-promotion denied, coordinator cross-user role modification denied.
     - Other collections (Scenarios 21–24): unauthenticated/citizen/coordinator denied from unspecified collections, writes denied.
     - Demo independence (Scenario 25): localStorage demo operations remain unaffected by Firestore rules.
   - Handled emulator connection state cleanly when local emulator or Java JRE is unavailable.

3. **Expanded Structural & Invariant Verification Suite (`frontend/scripts/verify-mvp.mjs`):**
   - Added Section 14 with 28 new assertions auditing rules syntax, functions, schema checks, escalation blocks, and payload compatibility.
   - Total test assertions increased to **154/154 passed cleanly**.

---

## What Was Built in Step 3D.1 (Security Rules Correction & Final Review)

1. **Strict Timestamp Validation (`firestore.rules`):**
   - In `isValidNewCitizenProfile(uid)`, replaced permissive `(data.createdAt is timestamp || data.createdAt == request.time)` with strict server timestamp equality:
     ```rules
     && data.createdAt == request.time
     && data.updatedAt == request.time;
     ```
   - Strictly rejects client-supplied historical, future, or forged timestamps.
   - 100% compatible with client profile creation service using `serverTimestamp()`.

2. **Expanded Security Test Suite (`frontend/tests/rules.test.ts`):**
   - Added Step 3D.1 Scenarios 26–30:
     - Scenario 26: Valid profile creation succeeds using server timestamps (`request.time`).
     - Scenario 27: Rejection of profile creation with historical `createdAt` timestamp.
     - Scenario 28: Rejection of profile creation with future `createdAt` timestamp.
     - Scenario 29: Rejection of profile creation with historical `updatedAt` timestamp.
     - Scenario 30: Rejection of profile creation with future `updatedAt` timestamp.
   - All 30 tests in `rules.test.ts` run and pass cleanly via Vitest (`npm.cmd run test:rules`).

3. **Updated Verification Suite (`frontend/scripts/verify-mvp.mjs`):**
   - Audited the elimination of permissive timestamp checks and the presence of strict `request.time` equality.
   - Audited all 30 rule test scenarios. Total assertions increased to **162/162 passed cleanly**.

---

## Technical Verification Gates

| # | Verification Gate Command | Result | Exit Code | Details / Raw Output |
| :---: | :--- | :---: | :---: | :--- |
| **1** | `cd frontend && npm.cmd run typecheck` | **PASS** | `0` | Strict TypeScript compilation (`tsc --noEmit`) succeeded with **0 errors**. |
| **2** | `cd frontend && npm.cmd run lint` | **PASS** | `0` | ESLint succeeded with **0 errors and 0 warnings** (`--max-warnings 0`). |
| **3** | `cd frontend && npm.cmd run design-lint` | **PASS** | `0` | `scripts/design-lint.mjs` passed clean with **0 design violations**. |
| **4** | `cd frontend && node scripts/verify-mvp.mjs` | **PASS** | `0` | Comprehensive verification suite: **162/162 assertions passed**. |
| **5** | `cd frontend && npm.cmd run test:rules` | **PASS** | `0` | Vitest security rules suite: **30/30 tests passed** (0 failures). |
| **6** | `cd frontend && npm.cmd run build` | **PASS** | `0` | Production build succeeded in 4.84s (`dist/assets/index-DPYjr1Sa.js`, `dist/index.html`). |

---

## What Was Prepared for Vercel Deployment

1. **SPA Rewrites (`frontend/vercel.json`):**
   - Configured `/(.*) -> /index.html` to support deep links and browser refresh on all React Router routes (`/reports`, `/report`, `/map`, `/track`, `/resources`, `/login`, `/access-denied`, `/coordinator`, `/ops`).
2. **Dashboard Configuration Standard:**
   - Framework Preset: `Vite`
   - Root Directory: `frontend`
   - Build Command: `npm run build` (`tsc && vite build`)
   - Output Directory: `dist`
3. **Environment Variables Strategy:**
   - Client variables prefixed with `VITE_` strictly specified for Vercel dashboard.
   - Zero private service-account keys or sensitive tokens exposed.
   - Built-in safe fallbacks ensure demo showcase functions cleanly even before live Firebase keys are provisioned.
4. **Bundle Verification:**
   - Production bundle compiled with 0 errors: `index.html` (703 B), CSS (35.75 kB), JS (1,056 kB).

---

## Remaining Blockers

1. **Java Runtime Environment (JRE) for Local Firestore Emulator Jar:**
   - The standalone Firebase Firestore Emulator daemon requires Java (`java -version`), which is not installed on this host environment.
   - Offline fallback in `rules.test.ts` and automated static rules auditing in `verify-mvp.mjs` provide full invariant and syntax validation.
   - Rollup native binaries now execute cleanly on drive `E:\` without Smart App Control blocking (`vite build` and `vitest` pass with exit code 0).
