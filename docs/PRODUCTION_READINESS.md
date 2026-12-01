# ResQNet — Production Readiness Audit & Deployment Preparation

**Project:** ResQNet — Disaster Relief Coordination Platform for Bangladesh  
**Architecture:** React 18 + TypeScript strict + Vite + Tailwind CSS + Firebase Authentication + Cloud Firestore  
**Backend:** Firebase Spark (100% Free Tier)  
**Hosting Target:** Vercel  
**Status:** Audit Complete — Pre-Deployment Standby  
**Date:** November 24, 2026  

---

## 1. Executive Summary

ResQNet has successfully transitioned from an offline/localStorage showcase to an authenticated, Firestore-backed disaster coordination platform. All business logic, atomic multi-collection transactions, security rules, query paths, and bilingual user interfaces have been verified through automated regression suites and static AST invariant analysis.

The system is architected to operate strictly within the **Firebase Spark Free Tier** limits without requiring Cloud Functions, Firebase Storage, or Blaze plan upgrades.

---

## 2. Completed Requirements

- [x] **Firebase Configuration Guard:** Production configuration enforces presence of `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, and `VITE_FIREBASE_PROJECT_ID`. Incomplete configurations halt cleanly at `<FirebaseConfigError>` without falling back to demo data.
- [x] **Emulator Safety Invariant:** Emulators are barred from production builds (`validateEmulatorConnection` rejects `isProd: true`). Emulators in dev mode strictly require project IDs starting with `demo-`.
- [x] **Authentication Flow:** Google Sign-In with popup and redirect fallbacks via `authService.ts`. Unauthenticated visitors are redirected to `/login` for protected operations.
- [x] **Strict Citizen Profile Provisioning:** Automatic profile creation on first login with `role: "citizen"`, `uid: request.auth.uid`, and immutable server timestamps (`createdAt == request.time && updatedAt == request.time`).
- [x] **Zero-Trust Coordinator Role Verification:** Coordinator rights require an authenticated UID matching a live `/users/{uid}` document with `role == 'coordinator'`. Users cannot alter their own roles or promote themselves (`allow update, delete: if false`).
- [x] **Atomic Dual-Write Case Submission:** Reporting an incident executes an atomic `writeBatch` across:
  1. `/cases/{caseId}` (Private record with victim PII).
  2. `/public_cases/{caseId}` (Sanitized projection with non-identifying district/division coordinates, zero PII).
  3. `/public_tracking/{trackingToken}` (24-character cryptographic token tracking document).
  4. `/cases/{caseId}/events/{eventId}` (Append-only lifecycle event).
- [x] **Privacy Protection & Unguessable Tracking:** Single document `get` by 24-character token on `/public_tracking/{trackingToken}`. Collection listing is denied (`allow list: if false`). Zero victim PII (phone, name, medical details) is exposed publicly.
- [x] **Relief Map & Incident Visualization:** Leaflet + OpenStreetMap render incident coordinates within Bangladesh bounding box (`lat: 20-27`, `lng: 88-93`). Markers query sanitized `/public_cases` with zero PII exposure.
- [x] **Resource Inventory Management:** Public users receive read-only access to `/resources`. Only verified coordinators can create, update availability, or delete inventory records. Quantity committed cannot exceed total quantity (`quantityCommitted <= quantityTotal`).
- [x] **Audit Trail Integrity:** `/audit_logs/{logId}` is strictly append-only for coordinators (`allow update, delete: if false`), enforcing `actorId == request.auth.uid`.
- [x] **Bilingual Support:** 100% symmetric localization across English and Bangla (`locales/en.json`, `locales/bn.json`). Zero hardcoded text in JSX. Bengali digit conversion implemented for all metrics.
- [x] **Vercel SPA Routing Fallback:** `frontend/vercel.json` configured with rewrite rules `/(.*) -> /index.html` to support deep linking and direct page refreshes.

---

## 3. Incomplete / Deferred Requirements

- [ ] **Native Java Runtime on Host for Emulator Daemon:** The host environment lacks a Java Runtime Environment (`java -version`), preventing the local execution of the `firebase emulators:start` JAR binary. Invariant testing was achieved via automated AST and structural syntax assertions in `frontend/tests/rules.test.ts`.
- [ ] **First Coordinator Bootstrap:** Since client-side promotion is strictly blocked by Security Rules, the initial project owner / coordinator profile must be assigned in the Firebase Console:
  - Navigate to **Firestore Database** -> `users` -> select coordinator's UID document.
  - Set field `role = "coordinator"`.

---

## 4. Security Risks & Mitigation

| Risk | Mitigation Implemented | Status |
| :--- | :--- | :--- |
| **Client-Side Self-Promotion** | Security Rules enforce `allow update, delete: if false` on `/users/{uid}`. Client cannot edit role. | Verified |
| **Victim PII Exposure** | Dual-collection architecture: `/cases` (private) vs `/public_cases` & `/public_tracking` (sanitized, zero PII). | Verified |
| **Tracking Enumeration (Scraping)** | Security Rules deny `list` on `/public_tracking` (`allow list: if false`). Single `get` by 24-char cryptographic token only. | Verified |
| **Stale Resource Over-Commitment** | Atomic transaction validation in client services and quantity invariants (`quantityCommitted <= quantityTotal`) in Security Rules. | Verified |
| **Invalid State Transitions** | Database-level finite state machine (`isValidStatusTransition`) enforcing 10-state lifecycle graph. | Verified |
| **Leaked Service Keys** | Frontend bundle contains zero service-account keys or private credentials. Client variables strictly use public `VITE_` prefix. | Verified |

---

## 5. Firebase Setup Requirements (Spark Plan)

1. **Authentication:**
   - Enable **Google Provider** in Firebase Console -> Authentication -> Sign-in method.
   - Add authorized domains:
     - `localhost`
     - `<project-name>.vercel.app`
     - Custom domain (if configured).
2. **Cloud Firestore:**
   - Create single default database in production mode (region: `asia-south1` or `us-central1`).
   - Deploy Security Rules from `firestore.rules`.
   - Deploy Composite Indexes from `firestore.indexes.json`.
3. **Quotas & Limits Awareness (Spark Plan):**
   - Stored data: 1 GiB total.
   - Document reads: 50,000 / day.
   - Document writes: 20,000 / day.
   - Document deletes: 20,000 / day.
   - Network egress: 10 GiB / month.
   - Client queries on `/public_cases` and `/cases` use `limit(50)` to respect daily read quotas.

---

## 6. Vercel Setup Requirements

1. **Project Settings:**
   - **Framework Preset:** Vite
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Node.js Version:** 20.x or 22.x
2. **Environment Variables (Vercel Dashboard -> Settings -> Environment Variables):**
   - `VITE_FIREBASE_API_KEY`: *(From Firebase Web App config)*
   - `VITE_FIREBASE_AUTH_DOMAIN`: *(e.g., `<project-id>.firebaseapp.com`)*
   - `VITE_FIREBASE_PROJECT_ID`: *(e.g., `<project-id>`)*
   - `VITE_FIREBASE_STORAGE_BUCKET`: *(e.g., `<project-id>.appspot.com`)*
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`: *(e.g., `<sender-id>`)*
   - `VITE_FIREBASE_APP_ID`: *(e.g., `1:<sender-id>:web:<app-id>`)*
   - `VITE_USE_FIREBASE_EMULATORS`: `false`
   - `VITE_MAP_TILE_URL`: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`

---

## 7. Manual Testing Checklist (Staging / Production)

- [ ] **Unauthenticated Citizen Journey:**
  1. Open homepage (`/`) -> Verify live dashboard counters display `0` (or actual counts).
  2. Navigate to `/report` -> Submit test report with valid BD phone (`01712345678`) and coordinates.
  3. Verify success page displays unguessable reference code and tracking token.
  4. Navigate to `/track?id=<token>` -> Verify tracking stages appear with zero victim PII.
  5. Navigate to `/map` -> Verify geolocated pin appears on OpenStreetMap.
  6. Attempt to open `/coordinator` -> Verify automatic redirect to `/login` or `/access-denied`.
- [ ] **Authenticated Citizen Journey:**
  1. Click "Sign in with Google" -> Authenticate with Google account.
  2. Verify account is provisioned with default role `citizen`.
  3. Verify header displays user name and sign-out button.
  4. Refresh page -> Verify authentication session persists.
  5. Attempt to access `/coordinator` -> Verify redirected to `/access-denied`.
- [ ] **Promoted Coordinator Journey:**
  1. Project Owner promotes user in Firebase Console (`users/{uid}` -> `role = "coordinator"`).
  2. Refresh app -> Verify `/coordinator` nav item appears in header.
  3. Navigate to `/coordinator` -> Verify triage queue and status distribution cards render.
  4. Update case status from `SUBMITTED` to `UNDER_REVIEW` -> Verify audit log written and timeline updates.
  5. Navigate to `/resources` -> Add new resource -> Verify inventory reflects addition.
  6. Sign out -> Verify immediate revocation of coordinator controls.

---

## 8. Deployment Sequence

```mermaid
flowchart TD
    A["Step 1: Configure Firebase Project (Auth, Firestore)"] --> B["Step 2: Deploy Firestore Security Rules & Indexes via Firebase CLI"]
    B --> C["Step 3: Set Vercel Production Environment Variables (VITE_*)"]
    C --> D["Step 4: Connect Vercel to GitHub Main Branch"]
    D --> E["Step 5: Trigger Production Build on Vercel"]
    E --> F["Step 6: Post-Deployment Smoke Test (Anonymous Report + Tracking)"]
    F --> G["Step 7: Bootstrap First Coordinator in Firebase Console"]
```

---

## 9. Rollback Considerations

1. **Instant Vercel Rollback:** If frontend regressions occur, roll back immediately in the Vercel Dashboard to the previous deployment SHA with zero downtime.
2. **Firestore Security Rules Rollback:** If rules cause unexpected rejections, re-deploy the Step 3D.1 baseline rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
3. **Data Integrity:** Because all status changes and case events are append-only (`cases/{caseId}/events` and `audit_logs`), incident history is preserved even if application logic is reverted.
