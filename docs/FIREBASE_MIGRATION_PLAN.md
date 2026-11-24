# ResQNet — Architecture Migration Plan: FastAPI/PostgreSQL to Firebase Full-Stack

**Status:** Proposed Architecture Assessment & Migration Plan  
**Lead Architect & Decision-Maker:** ChatGPT  
**Implementation Lead:** Antigravity  
**Target Architecture:** Firebase Serverless Full-Stack (Firestore, Cloud Functions TypeScript, Firebase Auth, Firebase Storage, Firebase Hosting, Firebase Emulator Suite)

---

## 1. Executive Summary & New Architecture

ResQNet is migrating from a traditional containerized Python/FastAPI/PostgreSQL stack to a unified, serverless **Google Firebase** full-stack architecture. This pivot resolves developer environment constraints (eliminating Docker, WSL, and native C-extension blocking under Windows Smart App Control), unifies language tooling around TypeScript across the entire codebase, and provides built-in offline synchronization, hosting, and identity management.

### The New Official Architecture Stack
* **Frontend Web & PWA:** React 18, TypeScript strict, Vite, Tailwind CSS, Lucide React, TanStack Query, React Hook Form, Zod, react-i18next.
* **Hosting & CDN:** Firebase Hosting (global edge CDN, automated SSL, PWA manifest and service worker delivery).
* **Database:** Cloud Firestore (NoSQL document store with realtime listener capabilities and native offline IndexedDB persistence).
* **Backend Logic & Security Boundary:** Firebase Cloud Functions v2 (TypeScript on Node.js 20/22 runtime). Handles atomic transactions, role assignment, rate-limited case tracking, and external API coordination.
* **Authentication:** Firebase Authentication (Session cookies / Auth tokens, custom claims for staff RBAC).
* **Storage:** Firebase Storage (secure, role-gated bucket for incident evidence, damage photos, and documentation).
* **Geospatial Processing:** Geohash indexing (`geofire-common`) combined with client-side/Cloud Function Haversine filtering, replacing PostGIS.
* **Maps Visualization:** Provider-agnostic adapter (`MapProvider`): MapLibre GL JS / Leaflet (OSM tiles) default; Google Maps JS API optional.
* **Local Development & CI:** Firebase Emulator Suite (Firestore, Auth, Functions, Storage, Hosting emulators) running natively without Docker.

---

## 2. Assessment of Existing Architecture & Artifacts

### 2.1 What Already Exists
During Phase 0, a complete baseline project structure was scaffolded:
* **Frontend:** Working Vite + React + TypeScript strict project with Tailwind CSS design tokens (`navy-900`, `ink`, `action-orange`, 4px/6px radius, 120ms transitions), custom design linter (`scripts/design-lint.mjs`), i18n dictionaries (`locales/bn.json` marked for native review, `locales/en.json`, `toBanglaDigits`), baseline routing shell, and unit tests passing in Vitest.
* **Documentation & Standards:** Binding rules in `AGENTS.md`, system requirements in `docs/SPEC.md`, and UI rules in `docs/DESIGN.md`.
* **Backend Scaffold:** FastAPI modular monolith, Pydantic v2 schemas, SQLAlchemy 2 sync models, Alembic migrations, and Docker Compose PostGIS definitions.

### 2.2 Bottlenecks in the Previous Stack
1. **Container & System Dependencies:** Docker was required exclusively for PostgreSQL + PostGIS. On developer laptops without Docker Desktop or WSL2, this blocked database bootstrapping.
2. **Windows 11 Code Integrity / Smart App Control:** Compiled Python C-extensions (`_pydantic_core`, `mypy`, `psycopg_binary`) were blocked by Windows Application Control policies.
3. **Dual Stack Complexity:** Maintaining Python 3.12 + FastAPI alongside React + TypeScript required dual toolchains, disparate linters, and complex type synchronization.

---

## 3. Preservation vs. Removal Analysis

### 3.1 Files to Preserve Unchanged (Zero Modifications)
These files strictly adhere to project standards and are 100% compatible with the Firebase stack:
* `docs/SPEC.md` — Functional specifications, lifecycle state machines, data integrity invariants.
* `docs/DESIGN.md` — Binding UI rules, design tokens, color palette, WCAG AA standards, layout rules.
* `frontend/tailwind.config.js` — Exact design system color ramps and spacing tokens.
* `frontend/postcss.config.js` — Tailwind build integration.
* `frontend/scripts/design-lint.mjs` — Banned pattern checker (rejects gradients, 2xl/3xl radius, emojis, lorem ipsum).
* `frontend/src/index.css` — CSS variables, 2px navy-900 focus ring, reduced-motion rules.
* `frontend/src/locales/bn.json` & `frontend/src/locales/en.json` — All user-facing strings and emergency notices.
* `frontend/src/shared/i18n/index.ts` — Language persistence and Bengali numeral formatter.
* `frontend/src/components/DemoBanner.tsx` — Visual `is_demo` indicator.
* `frontend/src/components/EmergencyNotice.tsx` — Mandatory 999 disclaimer.
* `frontend/src/routes/index.tsx` — Victim report and ops navigation shells.
* `frontend/tests/setup.ts` & `frontend/tests/health.test.tsx` — Component and i18n tests.

### 3.2 Files to Adapt / Refactor
* `frontend/package.json` — Add `firebase` client SDK and `geofire-common`; remove unused axios dependencies once migrated.
* `frontend/src/shared/api/client.ts` — Refactor from Axios HTTP client to a typed Firebase SDK wrapper (calling Firestore and Cloud Functions HTTPS callables).
* `frontend/src/App.tsx` — Wrap in Firebase Auth provider and TanStack Query provider.
* `frontend/.env.example` — Replace `VITE_API_BASE_URL` with Firebase Web App configuration keys (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, etc.).
* `PROGRESS.md` & `AGENTS.md` — Update gate commands, removing Docker/Pytest and adding Firebase Emulator / Functions test commands.

### 3.3 Files to Retire / Remove
Once Firebase implementation starts, the following directories will become completely obsolete:
* `docker-compose.dev.yml` and `docker-compose.yml`
* `docker/init-db.sh`
* Entire `backend/` directory:
  * `backend/alembic/` and `backend/alembic.ini`
  * `backend/requirements.txt` and `backend/pyproject.toml`
  * `backend/app/core/database.py` (SQLAlchemy engine/sessions)
  * `backend/app/common/models.py` (SQLAlchemy ORM base)
  * `backend/app/main.py` (FastAPI router)
  * `backend/app/cli.py` (FastAPI CLI)

---

## 4. Proposed Cloud Firestore Schema & Data Architecture

Firestore uses a flexible NoSQL document structure. To enforce the invariants in `SPEC.md` (audit trails, immutable original messages, separation of priority/verification/status), collections are structured with top-level root collections and append-only subcollections.

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : has
    USERS ||--o{ AUDIT_LOGS : generates
    CASES ||--o{ CASE_EVENTS : tracks
    CASES ||--o{ CASE_NOTES : contains
    CASES ||--o{ ASSIGNMENTS : receives
    RESOURCES ||--o{ RESOURCE_UPDATES : logs
    RESOURCES ||--o{ ASSIGNMENTS : allocated_to
    TEAMS ||--o{ TEAM_MEMBERS : includes
    TEAMS ||--o{ ASSIGNMENTS : assigned_to

    CASES {
        string id PK "UUID"
        string reference "RQ-7K3M9X"
        string client_submission_id "Unique idempotency"
        string tracking_pin_hash "HMAC-SHA256"
        string disaster_type "flood, cyclone, etc"
        string original_message "Immutable text"
        string status "SUBMITTED, UNDER_REVIEW, etc"
        string priority "UNASSESSED, LOW, HIGH, etc"
        string verification "UNVERIFIED, VERIFIED, etc"
        map location "lat, lng, geohash, address"
        map people_affected "total, vulnerable counts"
        array help_needed "rescue, food, medical"
        map contact "name, phone (role-gated)"
        boolean is_demo
        timestamp created_at
        timestamp updated_at
    }

    RESOURCES {
        string id PK
        string category "boat, vehicle, food, etc"
        number quantity_total
        number quantity_committed
        string status "CONFIRMED, RECHECK, etc"
        string geohash "Precision 7"
        map location "lat, lng, address"
        timestamp last_confirmed_at
        string last_confirmed_by
        boolean is_demo
    }

    ASSIGNMENTS {
        string id PK
        string case_id FK
        string resource_id FK
        string team_id FK
        number quantity
        string status "PROPOSED, ACTIVE, COMPLETED, CANCELLED"
        timestamp created_at
    }

    AUDIT_LOGS {
        string id PK
        string actor_id
        string action "STATUS_CHANGE, OVERRIDE, etc"
        string entity_type "cases, resources"
        string entity_id
        map before
        map after
        string reason
        timestamp timestamp
    }
```

### 4.1 Detailed Collection Definitions

#### 1. `cases` (Root Collection)
* `id` (String / UUID): Internal document ID (never exposed to victims).
* `reference` (String): Public code (e.g., `RQ-7K3M9X`, unambiguous alphabet). Indexed.
* `client_submission_id` (String): Client-generated unique UUID for idempotent submission deduplication.
* `tracking_pin_hash` (String): HMAC-SHA256 hash using server pepper.
* `disaster_type` (String): `flood`, `cyclone`, `storm`, `landslide`, `fire`, `building_collapse`, `medical`, `other`.
* `original_message` (String): Verbatim submission text (immutable).
* `status` (String): `SUBMITTED`, `UNDER_REVIEW`, `REVIEW_REQUIRED`, `VERIFIED`, `ASSIGNED`, `IN_PROGRESS`, `ASSISTANCE_DELIVERED`, `CLOSED`, `REOPENED`, `CANCELLED`.
* `priority` (String): `UNASSESSED` (default), `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.
* `priority_origin` (String): `HUMAN`, `SYSTEM`.
* `priority_reason` (String): Mandatory when changed by coordinator.
* `verification` (String): `UNVERIFIED` (default), `PARTIALLY_VERIFIED`, `VERIFIED`, `FLAGGED`.
* `location` (Map):
  * `lat` (Number), `lng` (Number), `geohash` (String, 7 chars ~150m).
  * `source`: `GPS`, `MAP_PIN`, `ADDRESS_ONLY`.
  * `accuracy_m` (Number, nullable).
  * `division_code`, `district_code`, `upazila_code`, `union_code` (Strings).
  * `address_text`, `landmark` (Strings).
* `people_affected` (Map): `total` (required/unknown), `children`, `elderly`, `disabled`, `medical_details`.
* `help_needed` (Array of Strings): `rescue`, `medical`, `food`, `water`, `shelter`, `medicine`, `other`.
* `contact` (Map — Restricted): `name`, `phone` (+880 format), `alternate_contact`.
* `is_demo` (Boolean).
* `created_at` (Timestamp), `updated_at` (Timestamp).

#### Subcollections under `cases/{caseId}/`:
* `events` (Append-Only): `id`, `event_type`, `from_state`, `to_state`, `actor_id`, `actor_role`, `reason`, `timestamp`.
* `notes` (Internal Staff Notes): `id`, `author_id`, `author_name`, `text`, `is_public_safe`, `timestamp`.

#### 2. `resources` (Root Collection)
* `id` (String): Unique identifier.
* `category` (String): `rescue_boat`, `vehicle`, `ambulance`, `rescue_team`, `volunteer_group`, `food`, `water`, `medicine`, `medical_equipment`, `rescue_equipment`, `shelter`, `other`.
* `quantity_total` (Number), `quantity_committed` (Number).
* `status` (String): `CONFIRMED`, `RECHECK`, `UNAVAILABLE`, `ASSIGNED`.
* `location` (Map): `lat`, `lng`, `geohash`, `operating_area`.
* `last_confirmed_at` (Timestamp), `last_confirmed_by` (String).
* `responsible_type` (String: `ORGANIZATION` | `PERSON`), `responsible_id` (String).
* `is_demo` (Boolean).
* Subcollection: `updates` (Append-only availability confirmations).

#### 3. `teams` (Root Collection)
* `id` (String), `name` (String), `organization_id` (String).
* `leader_name` (String), `contact_phone` (String).
* `capabilities` (Array of Strings), `operating_area` (String).
* `base_location` (Map: `lat`, `lng`, `geohash`).
* `is_active` (Boolean), `last_confirmed_at` (Timestamp).
* Subcollection: `members` (`id`, `name`, `phone`, `role`).

#### 4. `assignments` (Root Collection)
* `id` (String), `case_id` (String), `resource_id` (String, nullable), `team_id` (String, nullable).
* `quantity` (Number), `instructions` (String).
* `status` (String): `PROPOSED`, `ACTIVE`, `COMPLETED`, `CANCELLED`.
* `assigned_by` (String), `created_at` (Timestamp), `updated_at` (Timestamp).
* Subcollection: `assignment_events` (Append-only).

#### 5. `audit_logs` (Root Collection — Append-Only)
* Immutable record of all mutations, overrides, logins, and sensitive data reads.

#### 6. `app_settings` (Root Collection)
* Singleton document `config`:
  * `staleness_thresholds_hours`: `{ rescue_boat: 6, vehicle: 6, ambulance: 6, supplies: 24, shelter: 12 }`.
  * `national_emergency_number`: `"999"`.

#### 7. `tracking_rate_limits` (Root Collection — Internal Backend Only)
* Documents keyed by hashed reference or client IP tracking invalid verification attempts with automatic 15-minute lockouts.

---

## 5. Security & Authentication Architecture

### 5.1 Role-Based Access Control (Custom Claims)
Firebase Authentication handles email/password authentication for NGO staff. User roles are embedded directly into **Firebase Auth Custom Claims**:
```typescript
interface ResQNetCustomClaims {
  role: "VOLUNTEER" | "RESCUE_TEAM" | "COORDINATOR" | "RESOURCE_MANAGER" | "ADMIN";
  orgId: string;
  assignedTeamId?: string; // For RESCUE_TEAM members
}
```

#### Security Guarantee: No Client-Side Elevation
* The client cannot modify its own token claims.
* Roles are provisioned exclusively via a secure Cloud Function (`adminSetUserRole`) that verifies `request.auth.token.role === 'ADMIN'`.
* Initial admin bootstrap is executed using a trusted Node.js CLI script via the Firebase Admin SDK (`npm run create-admin`), prompting interactively for password without exposing credentials.

### 5.2 Firestore Security Rules (`firestore.rules`)
Firestore rules enforce granular authorization directly at the database engine:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isAuthenticated() {
      return request.auth != null;
    }

    function hasRole(role) {
      return isAuthenticated() && request.auth.token.role == role;
    }

    function isStaff() {
      return isAuthenticated() && request.auth.token.role in [
        'VOLUNTEER', 'RESCUE_TEAM', 'COORDINATOR', 'RESOURCE_MANAGER', 'ADMIN'
      ];
    }

    function isCoordinatorOrAdmin() {
      return hasRole('COORDINATOR') || hasRole('ADMIN');
    }

    // 1. Cases Collection
    match /cases/{caseId} {
      // Victims NEVER read directly; public tracking goes through Cloud Function
      allow read: if isStaff();
      
      // Public submissions are handled via Cloud Function (validates captcha/idempotency/hashing)
      // Coordinators and Admins can update state
      allow update: if isCoordinatorOrAdmin();
      allow delete: if false; // Cases are never hard-deleted

      // Case Events: Append-only
      match /events/{eventId} {
        allow read: if isStaff();
        allow create: if isCoordinatorOrAdmin();
        allow update, delete: if false;
      }

      // Case Notes: Internal staff notes
      match /notes/{noteId} {
        allow read: if isStaff();
        allow create: if isStaff();
        allow update, delete: if false;
      }
    }

    // 2. Resources Collection
    match /resources/{resourceId} {
      allow read: if isStaff();
      allow create, update: if hasRole('RESOURCE_MANAGER') || hasRole('ADMIN');
      allow delete: if false;

      match /updates/{updateId} {
        allow read: if isStaff();
        allow create: if hasRole('RESOURCE_MANAGER') || hasRole('ADMIN');
        allow update, delete: if false;
      }
    }

    // 3. Teams Collection
    match /teams/{teamId} {
      allow read: if isStaff();
      allow write: if hasRole('RESOURCE_MANAGER') || hasRole('ADMIN');
    }

    // 4. Assignments
    match /assignments/{assignmentId} {
      allow read: if isStaff();
      allow write: if isCoordinatorOrAdmin();
    }

    // 5. Audit Logs: Append-only for Admin SDK, read-only for Admin
    match /audit_logs/{logId} {
      allow read: if hasRole('ADMIN');
      allow write: if false; // Only Cloud Functions / Admin SDK can write
    }

    // 6. Settings
    match /app_settings/{document=**} {
      allow read: if isStaff();
      allow write: if hasRole('ADMIN');
    }
  }
}
```

### 5.3 Firebase Storage Security Rules (`storage.rules`)
```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /cases/{caseId}/{fileName} {
      // Only authenticated coordinators or admins can view uploaded case evidence
      allow read: if request.auth != null && 
        request.auth.token.role in ['COORDINATOR', 'ADMIN', 'RESCUE_TEAM'];
      // Upload restricted to verified formats and < 5MB
      allow write: if request.auth != null &&
        request.resource.size < 5 * 1024 * 1024 &&
        request.resource.contentType.matches('image/(jpeg|png|webp)');
    }
  }
}
```

---

## 6. Cloud Functions Architecture (Trusted Operations)

Cloud Functions v2 (written in TypeScript with Firebase Admin SDK) executes operations that require backend secrets, cryptographic hashing, or strict multi-document ACID transactions.

```
functions/
├── package.json
├── tsconfig.json
└── src/
    ├── index.ts                     # Function export registry
    ├── config.ts                    # Secret management (PEPPER_SECRET)
    ├── cases/
    │   ├── submitReport.ts          # Public emergency submission
    │   ├── trackCase.ts             # Secure rate-limited tracking
    │   └── updateCaseStatus.ts      # State machine enforcement
    ├── resources/
    │   └── assignResource.ts        # Concurrency & row-locking transaction
    ├── auth/
    │   └── manageRoles.ts           # Admin custom claims manager
    └── cron/
        └── checkStaleness.ts        # Scheduled resource freshness monitor
```

### 6.1 Function Specifications

| Function Name | Trigger | Auth Required | Purpose & Invariant Enforced |
| :--- | :--- | :--- | :--- |
| `submitEmergencyReport` | HTTPS Callable | None (Public) | Generates `RQ-XXXXXX` reference, creates HMAC-SHA256 tracking PIN hash, validates `client_submission_id` for idempotency, computes geohash, writes `cases` and `events` atomically, returns reference and PIN once. |
| `trackEmergencyCase` | HTTPS Callable | None (Public) | Accepts `reference` and `pin`. Enforces rate-limiting (5 failures / 15 min lockout). Compares HMAC hash. Returns **strictly sanitized public view** (reference, submitted_at, public status label, public timeline). Zero victim PII or medical data. |
| `updateCaseStatus` | HTTPS Callable | Coordinator / Admin | Enforces state transition table from `SPEC.md §6`. Requires mandatory reason for reopens and cancellations. Writes `case_events` and `audit_logs` atomically. |
| `assignResource` | HTTPS Callable | Coordinator / Admin | **Concurrency Control:** Executes a Firestore `runTransaction()`. Reads resource document, verifies `quantity_committed + requested <= quantity_total`. Increments `quantity_committed`, creates `assignments` document, writes `assignment_events` and `audit_logs`. Rejects concurrent race conditions with HTTP 409 conflict. |
| `adminSetUserRole` | HTTPS Callable | Admin Only | Assigns role custom claims to users. Rejects attempts to self-escalate or set roles above caller's permission. |
| `checkResourceStaleness`| Scheduled (PubSub) | System | Runs hourly. Compares `last_confirmed_at` against `app_settings` thresholds. Marks stale resources as `RECHECK` and logs event. |

---

## 7. Geospatial Operations Without PostGIS

In the previous design, PostGIS handled bounding box queries and distance sorting via `ST_DWithin` and `ST_Distance`.

### Firebase Geohash Implementation
Using `geofire-common`:
1. **Indexing on Write:** When a case, resource, or team base point is saved, its latitude/longitude is encoded into a 7-character Geohash (~150m cell) stored in `location.geohash`.
2. **Querying Bounding Boxes:** To find resources within radius $R$ of a case:
   ```typescript
   import * as geofire from 'geofire-common';

   const center = [caseLat, caseLng];
   const radiusInM = 15000; // 15 km
   const bounds = geofire.geohashQueryBounds(center, radiusInM);
   
   // Query Firestore using range filters for each geohash box
   const promises = bounds.map(b => 
     firestore.collection('resources')
       .where('status', '==', 'CONFIRMED')
       .orderBy('location.geohash')
       .startAt(b[0])
       .endAt(b[1])
       .get()
   );
   ```
3. **Haversine Distance Filtering:** Post-filter the resulting documents in Cloud Functions or client-side using `geofire.distanceBetween([lat1, lng1], [lat2, lng2])`, removing false positives outside the radius and sorting by exact kilometer distance.
4. **Explainable Matching (SPEC §7):** The matching service ranks candidate resources deterministically by: (1) capability match, (2) available quantity, (3) Haversine distance, (4) freshness of `last_confirmed_at`, (5) uncommitted status, returning human-readable explanation chips.

---

## 8. Offline & PWA Strategy

Firestore features native offline persistence that integrates seamlessly with PWA service workers:

* **Firestore Offline Persistence:** Enabled in `src/shared/api/firebase.ts` via `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`. All queried cases and resources remain readable offline.
* **Draft Autosaving:** Form progress is autosaved to `localStorage` / `IndexedDB` with minimal fields. Sensitive medical details and contact numbers are purged from local storage on confirmed submission or after 24 hours.
* **Network Status UI:** The persistent footer and header display live status: *"Saved on this phone"*, *"Waiting to send"*, or *"Sent"*, fulfilling `DESIGN.md` rules.
* **Service Worker Caching:** Handled via `vite-plugin-pwa`, caching static assets, fonts (`IBM Plex Sans`, `Noto Sans Bengali`), and core shell bundles. Never caches API responses containing victim PII.

---

## 9. Testing Strategy (Firebase Emulator Suite)

All local development and automated testing will run natively using the **Firebase Emulator Suite** without requiring Docker or cloud connectivity:

* **Emulators Configured:** Authentication, Firestore, Cloud Functions, Storage, and Hosting.
* **Configuration:** `firebase.json` maps emulator ports (e.g., Firestore on `8080`, Auth on `9099`, Functions on `5001`).
* **Test Runners:**
  * **Unit & Component Tests (Frontend):** Vitest + React Testing Library (mocking Firebase SDK or connecting to local emulators).
  * **Rules Testing:** `@firebase/rules-unit-testing` testing every legal and illegal path in `firestore.rules` (victim PII isolation, role restrictions, append-only rules).
  * **Integration Tests (Cloud Functions):** Mocha/Jest or Vitest running against the Functions and Firestore emulators to assert transaction locking, tracking lockout, and status transitions.
  * **E2E Tests:** Playwright (Chromium only, 1 worker per machine constraint) pointing to local Vite dev server and Firebase Emulators.

---

## 10. Billing & Free Tier Safety (Spark Plan Compliance)

Per project guidelines:
* **No Unapproved Charges:** Development and testing will use the **Firebase Local Emulator Suite**, which runs 100% locally on `localhost` with **zero cloud deployment, zero billing account requirement, and zero cost**.
* **Spark Plan (Free Tier) Limits:**
  * Cloud Firestore: 50,000 reads/day, 20,000 writes/day, 1 GB stored.
  * Firebase Auth: 50,000 monthly active users.
  * Firebase Hosting: 10 GB storage, 360 MB/day transfer.
* **Cloud Functions Requirement:** Note that deploying Cloud Functions to production Google Cloud requires the Blaze (pay-as-you-go) plan, but comes with a generous free monthly allowance (2M invocations/month). **No cloud deployment or plan upgrade will occur without explicit user approval.** Emulators completely bypass this requirement for all development phases.

---

## 11. Ordered Migration Roadmap

The migration proceeds in strict, verifiable phases:

```mermaid
flowchart TD
    P0["Phase 0.1: Project Re-Scaffolding<br/>(Firebase Config, Emulators, Cleanup)"]
    P0 --> P1["Phase 0.2: Cloud Functions Foundation<br/>(Submission, Tracking, Security Rules)"]
    P1 --> P2["Phase 0.3: Frontend Firebase Client<br/>(Auth Context, API Adapter, Rules Test)"]
    P2 --> P3["Phase 1: Design System & Styleguide<br/>(Visual Verification in Bangla & English)"]
    P3 --> P4["Phase 2: Auth & Staff RBAC<br/>(Custom Claims, Sessions, Audit Trail)"]
    P4 --> P5["Phases 3-8: Product Delivery<br/>(Victim Flow, Cases, Resources, Ops Map)"]
```

### Phase Breakdown

#### Phase 0.1: Project Re-Scaffolding & Configuration
1. Create `firebase.json`, `.firebaserc`, and `firestore.indexes.json` with emulator configurations.
2. Initialize `functions/` TypeScript directory with Admin SDK, linting, and type definitions.
3. Install `firebase` and `geofire-common` in `frontend/package.json`.
4. Safely retire old `backend/` and Docker files.
5. **Gate Verification:** Firebase Emulator Suite boots clean on `localhost`; frontend builds cleanly with `npm run build`.

#### Phase 0.2: Core Security Rules & Essential Functions
1. Implement `firestore.rules` and `storage.rules`.
2. Implement `submitEmergencyReport` and `trackEmergencyCase` in Cloud Functions.
3. Write automated security rules tests via `@firebase/rules-unit-testing`.
4. **Gate Verification:** Security rules suite passes with 100% coverage on role boundaries and tracking lockout.

#### Phase 0.3: Frontend Firebase Client Layer
1. Implement `src/shared/api/firebase.ts` with emulator auto-detection.
2. Refactor `src/shared/api/client.ts` to call Firebase services.
3. Connect `App.tsx` and verify test suite passes in Vitest.
4. **Gate Verification:** `npm run typecheck`, `npm run design-lint`, `npm run test` all pass cleanly.

---

## 12. Recommended First Implementation Task

### **Task: Phase 0.1 — Firebase Workspace Initialization & Emulator Scaffolding**
1. Add `firebase.json` and `.firebaserc` configuring the local Firestore, Auth, Functions, and Storage emulators.
2. Initialize `functions/` package (TypeScript, `@google-cloud/firestore`, `firebase-admin`, `firebase-functions`, `geofire-common`).
3. Add `firebase` and `geofire-common` to `frontend/package.json`, updating `frontend/src/shared/api/firebase.ts`.
4. Remove legacy Docker Compose and `backend/` scaffolding.
5. Verify that the Firebase Emulator Suite starts up cleanly and the frontend compiles with zero TypeScript errors and zero design violations.

---

*This document is submitted for review and approval by **ChatGPT** before any file modifications or package installations occur.*
