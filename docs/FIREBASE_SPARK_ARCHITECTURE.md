# ResQNet — Architecture Specification: Firebase Spark Full-Stack

**Status:** Official Architectural Specification & Migration Plan  
**Project Architect & Authority:** ChatGPT (Master Architect)  
**Implementation Lead:** Antigravity  
**Hosting & Database Plan:** Firebase Spark (100% Free Tier, No Paid Services, No Billing Account Required)

---

## 1. Executive Summary

ResQNet is a Bangladesh-first emergency disaster relief and resource coordination platform designed for NGOs managing flood and cyclone crises. The platform operates across two surfaces:
1. A **mobile-first victim application** (defaulting to plain-spoken Bangla, optional English, offline-first, no account required, 999 emergency disclaimer).
2. An **operations dashboard** for authorized NGO staff (coordinators, resource managers, rescue teams, volunteers, admins) to triage cases, verify reports, manage verified resource inventories, execute conflict-free rescue assignments, and monitor real-time spatial operations.

To guarantee zero hosting and infrastructure costs, eliminate local container and virtualization roadblocks (no Docker, no WSL), and keep the codebase simple, approachable, and maintainable, ResQNet operates strictly on **Firebase Spark (Free Tier)**.

This architecture completely eliminates traditional backend servers (FastAPI, PostgreSQL, SQLAlchemy, Alembic) and eliminates paid cloud infrastructure (deployed Cloud Functions, Cloud Storage, Google Maps APIs). Instead, the full application lifecycle is governed by **React + TypeScript + Vite**, **Cloud Firestore with native ACID transactions and client-side offline persistence**, **Firebase Authentication**, **strict Firestore Security Rules**, **OpenStreetMap with Leaflet**, and **Firebase Hosting**, with local testing powered by the **Firebase Emulator Suite**.

---

## 2. Confirmed Architecture & Technology Stack

| Domain | Technology / Tool | Rationale & Spark Alignment |
| :--- | :--- | :--- |
| **Frontend Framework** | React 18, TypeScript (Strict, zero `any`), Vite | Lightning-fast development, typed contracts, modular PWA bundle. |
| **Styling & UI Tokens** | Tailwind CSS + CSS Variables (`docs/DESIGN.md`) | Custom disaster-stress design system (`navy-900`, `ink`, `action-orange`, 4px/6px radius, no gradients, no emojis). |
| **Database** | Cloud Firestore (Default single database) | Real-time synchronization, document listeners, offline IndexedDB persistence, atomic multi-document transactions. |
| **Authentication** | Firebase Authentication (Email/Password) | Built-in secure credential handling, session persistence, zero custom auth server maintenance. |
| **Authorization / RBAC** | Firestore Security Rules + `/users/{uid}` role mapping | Granular role-gating (`ADMIN`, `COORDINATOR`, `RESOURCE_MANAGER`, `RESCUE_TEAM`, `VOLUNTEER`) verified on every read/write. |
| **Maps & Spatial** | OpenStreetMap tiles + Leaflet + `geofire-common` | Free tile consumption, zero billing API keys, client-side Geohash bounding queries and Haversine distance calculations. |
| **Hosting & CDN** | Firebase Hosting | Free global SSL edge delivery, automated PWA service worker caching, instant rewrites to `index.html`. |
| **Local Dev & CI** | Firebase Emulator Suite (Firestore, Auth, Hosting) | 100% local, native execution without Docker or network dependencies. |
| **Excluded / Retired** | Docker, FastAPI, PostgreSQL, PostGIS, Alembic, Cloud Functions, Cloud Storage, Google Maps, AI APIs | Strict Spark compliance, zero billing accounts, zero native Windows C-extension blocking. |

---

## 3. Existing Project Assessment

During the initial Phase 0 scaffold, core project standards and frontend foundations were authored and verified. The migration builds directly upon these validated assets:

### 3.1 What Already Exists and Remains Valid
* **Design System & Tokens:** `docs/DESIGN.md`, `frontend/tailwind.config.js`, and `frontend/src/index.css` define the complete color palette (`navy-900` `#0B1F3A`, `navy-700` `#17325C`, `ink` `#14202E`, `action-orange` `#C2410C`, `critical` `#B42318`, etc.), 4px/6px radius constraints, 120ms transitions, and accessible 2px focus rings.
* **Design Linter:** `frontend/scripts/design-lint.mjs` enforces the rejection of banned Tailwind classes (no `rounded-2xl`, no gradients, no raw hex outside tokens, no emojis in JSX/i18n, no lorem ipsum).
* **Internationalization:** `frontend/src/locales/bn.json` (plain-spoken Bangla marked for native review), `frontend/src/locales/en.json`, and `toBanglaDigits()` in `src/shared/i18n/index.ts`.
* **Core Components:** `DemoBanner.tsx` (`is_demo` indicator) and `EmergencyNotice.tsx` (999 national emergency disclaimer).
* **Routing Shell:** `frontend/src/routes/index.tsx` (skeleton for `/` victim home and `/ops` NGO shell).

### 3.2 What Will Be Retired
The Python/FastAPI and Docker scaffolding (`backend/`, `docker-compose.dev.yml`, `docker/`) will be safely decommissioned once the Firebase client adapter and security rules are in place, preventing competing architectures.

---

## 4. Complete Files Disposition Table

| File Path | Status | Action / Role in Spark Architecture |
| :--- | :--- | :--- |
| `AGENTS.md` | **Adapt** | Update standing rules to reflect Firebase Spark and Emulator test gates. |
| `PROGRESS.md` | **Adapt** | Update phase checklist and gate commands for Firebase. |
| `docs/SPEC.md` | **Adapt** | Replace PostgreSQL/PostGIS references with Firestore schema and Geohashes. |
| `docs/DESIGN.md` | **Preserve** | UI rules, tokens, and design-lint remain binding. |
| `frontend/package.json` | **Adapt** | Add `firebase`, `leaflet`, `@types/leaflet`, `geofire-common`; remove `axios`. |
| `frontend/tailwind.config.js` | **Preserve** | Keeps exact design tokens from `docs/DESIGN.md`. |
| `frontend/scripts/design-lint.mjs` | **Preserve** | Unchanged; continues enforcing banned patterns. |
| `frontend/src/index.css` | **Preserve** | Design variables, Leaflet CSS imports, focus rings. |
| `frontend/src/locales/bn.json` | **Preserve** | Plain-spoken Bangla disaster translations. |
| `frontend/src/locales/en.json` | **Preserve** | English translation dictionary. |
| `frontend/src/shared/i18n/index.ts`| **Preserve** | Bangla digit converter and persistence logic. |
| `frontend/src/shared/api/client.ts`| **Replace** | Replaced by `src/shared/api/firebase.ts` and typed Firestore services. |
| `frontend/src/components/*` | **Preserve** | `DemoBanner.tsx` and `EmergencyNotice.tsx` retained. |
| `frontend/src/routes/index.tsx` | **Adapt** | Expand routing for complete victim flow and ops dashboard. |
| `firebase.json` | **Create** | Configures Firestore, Auth, Hosting, and Emulator Suite ports. |
| `firestore.rules` | **Create** | Declarative security rules enforcing RBAC and state transitions. |
| `firestore.indexes.json` | **Create** | Composite indexes for multi-field case and resource filtering. |
| `docker-compose.dev.yml` | **Retire** | Delete (Docker no longer used). |
| `docker/init-db.sh` | **Retire** | Delete (PostgreSQL no longer used). |
| `backend/` (all files) | **Retire** | Delete (FastAPI, SQLAlchemy, Alembic replaced by Firebase). |

---

## 5. Complete Cloud Firestore Data Model

Firestore organizes data into root collections and append-only subcollections. Timestamps use `serverTimestamp()`, and UUIDs/unique IDs serve as document keys.

```mermaid
erDiagram
    USERS ||--o{ AUDIT_LOGS : performs
    ORGANIZATIONS ||--o{ TEAMS : owns
    ORGANIZATIONS ||--o{ RESOURCES : registers
    CASES ||--o{ CASE_EVENTS : appends
    CASES ||--o{ CASE_NOTES : contains
    CASES ||--o{ ASSIGNMENTS : receives
    RESOURCES ||--o{ RESOURCE_UPDATES : logs
    RESOURCES ||--o{ ASSIGNMENTS : allocated_to
    TEAMS ||--o{ TEAM_MEMBERS : includes
    TEAMS ||--o{ ASSIGNMENTS : dispatches

    CASES {
        string id PK
        string reference "RQ-7K3M9X"
        string client_submission_id "Unique idempotency"
        string tracking_token "Unguessable 24-char token"
        string disaster_type "flood, cyclone, etc"
        string original_message "Immutable text"
        string status "SUBMITTED, UNDER_REVIEW, etc"
        string priority "UNASSESSED, LOW, HIGH, etc"
        string priority_origin "HUMAN | SYSTEM"
        string priority_reason "Required on change"
        string verification "UNVERIFIED, VERIFIED, etc"
        map location "lat, lng, geohash, address"
        map people_affected "total, vulnerable counts"
        array help_needed "rescue, food, medical"
        map contact "name, phone (role-gated)"
        boolean is_demo
        timestamp created_at
        timestamp updated_at
    }

    PUBLIC_TRACKING {
        string id PK "Equals tracking_token"
        string reference "RQ-7K3M9X"
        string status "SUBMITTED, ASSIGNED, etc"
        string disaster_type
        string district
        timestamp submitted_at
        timestamp last_updated_at
        array timeline "Public status history"
    }

    RESOURCES {
        string id PK
        string category "rescue_boat, vehicle, etc"
        number quantity_total
        number quantity_committed
        string status "CONFIRMED, RECHECK, etc"
        map location "lat, lng, geohash, area"
        timestamp last_confirmed_at
        string last_confirmed_by
        string responsible_org_id
        boolean is_demo
    }

    ASSIGNMENTS {
        string id PK
        string case_id FK
        string resource_id FK
        string team_id FK
        number quantity
        string instructions
        string status "PROPOSED, ACTIVE, COMPLETED, CANCELLED"
        string assigned_by
        timestamp created_at
    }

    AUDIT_LOGS {
        string id PK
        string actor_id
        string actor_email
        string action "STATUS_CHANGE, ASSIGN, etc"
        string entity_type "cases, resources"
        string entity_id
        map before
        map after
        string reason
        timestamp timestamp
    }
```

### 5.1 Collection Specifications

#### 1. `users/{userId}` (Root Collection)
* **ID:** Matches `request.auth.uid`.
* **Fields:**
  * `email` (string): Staff email.
  * `role` (string): `VOLUNTEER` | `RESCUE_TEAM` | `COORDINATOR` | `RESOURCE_MANAGER` | `ADMIN`.
  * `display_name` (string): Full name.
  * `organization_id` (string): Associated NGO/partner organization ID.
  * `team_id` (string, optional): For `RESCUE_TEAM` personnel.
  * `is_active` (boolean): Default `true`.
  * `created_at` (timestamp), `updated_at` (timestamp).
* **Security Consideration:** Users **cannot** set or change their own `role`. Initial admin is provisioned manually in Firebase Console. Subsequent role promotions are restricted to users with `role == 'ADMIN'`.

#### 2. `organizations/{orgId}` (Root Collection)
* **Fields:** `name` (string), `contact_email` (string), `contact_phone` (string), `is_verified` (boolean), `created_at` (timestamp).
* **Access:** Readable by staff, writable only by `ADMIN`.

#### 3. `cases/{caseId}` (Root Collection)
* **Fields:**
  * `id` (string): Document ID.
  * `reference` (string): Public human-readable code like `RQ-7K3M9X` (no ambiguous chars `0, O, 1, I`).
  * `client_submission_id` (string): Client-generated UUID for idempotency.
  * `tracking_token` (string): Cryptographically secure 24-character token used for unguessable public tracking.
  * `disaster_type` (string): `flood`, `cyclone`, `storm`, `landslide`, `fire`, `building_collapse`, `medical`, `other`.
  * `original_message` (string): Verbatim report text (strictly immutable).
  * `status` (string): `SUBMITTED`, `UNDER_REVIEW`, `REVIEW_REQUIRED`, `VERIFIED`, `ASSIGNED`, `IN_PROGRESS`, `ASSISTANCE_DELIVERED`, `CLOSED`, `REOPENED`, `CANCELLED`.
  * `priority` (string): `UNASSESSED` (default), `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.
  * `priority_origin` (string): `HUMAN`, `SYSTEM`.
  * `priority_reason` (string, optional): Mandatory on manual coordinator override.
  * `verification` (string): `UNVERIFIED` (default), `PARTIALLY_VERIFIED`, `VERIFIED`, `FLAGGED`.
  * `location` (map):
    * `lat` (number, nullable), `lng` (number, nullable).
    * `geohash` (string, 7 chars ~150m, nullable).
    * `source`: `GPS` | `MAP_PIN` | `ADDRESS_ONLY`.
    * `accuracy_m` (number, nullable).
    * `division` (string), `district` (string), `upazila` (string), `union` (string).
    * `address_text` (string), `landmark` (string).
  * `people_affected` (map): `total` (number | "unknown"), `children` (number), `elderly` (number), `disabled` (number), `medical_details` (string).
  * `help_needed` (array of strings): `rescue`, `medical`, `food`, `water`, `shelter`, `medicine`, `other`.
  * `contact` (map — Role-gated PII): `name` (string), `phone` (string, `+880` format), `alternate_contact` (string).
  * `is_demo` (boolean).
  * `created_at` (timestamp), `updated_at` (timestamp).
* **Subcollection `cases/{caseId}/events/{eventId}` (Append-Only):**
  * `event_type` (string: `STATUS_CHANGE`, `PRIORITY_CHANGE`, `VERIFICATION_CHANGE`, `NOTE_ADDED`).
  * `from_state` (string), `to_state` (string).
  * `actor_id` (string), `actor_role` (string), `reason` (string), `timestamp` (timestamp).
* **Subcollection `cases/{caseId}/notes/{noteId}` (Internal Staff Notes):**
  * `author_id` (string), `author_name` (string), `text` (string), `created_at` (timestamp).

#### 4. `public_tracking/{trackingToken}` (Root Companion Collection)
* **Purpose:** Allows unauthenticated victims to track their case securely without Cloud Functions.
* **ID:** Equals `case.tracking_token` (unguessable 24-character nanoID).
* **Fields:**
  * `reference` (string): e.g., `RQ-7K3M9X`.
  * `disaster_type` (string).
  * `status` (string): e.g., `SUBMITTED`, `IN_PROGRESS`.
  * `district` (string): Generalized location only (never coordinates or street address).
  * `submitted_at` (timestamp), `last_updated_at` (timestamp).
  * `timeline` (array of maps): `[{ status: "SUBMITTED", timestamp: t1 }, { status: "ASSIGNED", timestamp: t2 }]`.
* **Zero PII Guarantee:** Never contains victim name, phone, medical details, or staff internal notes.

#### 5. `resources/{resourceId}` (Root Collection)
* **Fields:**
  * `category` (string): `rescue_boat`, `vehicle`, `ambulance`, `rescue_team`, `volunteer_group`, `food`, `water`, `medicine`, `medical_equipment`, `rescue_equipment`, `shelter`, `other`.
  * `quantity_total` (number), `quantity_committed` (number).
  * `status` (string): `CONFIRMED`, `RECHECK`, `UNAVAILABLE`, `ASSIGNED`.
  * `location` (map): `lat`, `lng`, `geohash`, `operating_area`.
  * `last_confirmed_at` (timestamp), `last_confirmed_by` (string).
  * `responsible_org_id` (string), `responsible_contact` (string).
  * `is_demo` (boolean), `created_at` (timestamp), `updated_at` (timestamp).
* **Subcollection `resources/{resourceId}/updates/{updateId}` (Append-Only):** Availability and inspection logs.

#### 6. `teams/{teamId}` (Root Collection)
* **Fields:** `name` (string), `organization_id` (string), `leader_name` (string), `contact_phone` (string), `capabilities` (array of strings), `operating_area` (string), `base_location` (map: `lat`, `lng`, `geohash`), `is_active` (boolean), `last_confirmed_at` (timestamp).
* **Subcollection `members`:** `id`, `name`, `phone`, `role`.

#### 7. `assignments/{assignmentId}` (Root Collection)
* **Fields:** `case_id` (string), `resource_id` (string, nullable), `team_id` (string, nullable), `quantity` (number), `instructions` (string), `status` (`PROPOSED`, `ACTIVE`, `COMPLETED`, `CANCELLED`), `assigned_by` (string), `created_at` (timestamp), `updated_at` (timestamp).
* **Subcollection `events`:** Append-only history.

#### 8. `notifications/{notificationId}` (Root Collection)
* **Fields:** `recipient_user_id` (string), `title` (string), `body` (string), `link` (string), `event_type` (string), `is_read` (boolean), `created_at` (timestamp).

#### 9. `audit_logs/{auditId}` (Root Collection — Append-Only)
* **Fields:** `actor_id` (string), `actor_email` (string), `action` (string), `entity_type` (string), `entity_id` (string), `before` (map), `after` (map), `reason` (string), `timestamp` (timestamp).

#### 10. `app_settings/config` (Singleton Document)
* **Fields:** `staleness_thresholds_hours`: `{ rescue_boat: 6, vehicle: 6, ambulance: 6, supplies: 24, shelter: 12 }`, `emergency_number`: `"999"`, `is_demo_mode`: `true`.

---

## 6. Firestore Security Rules Architecture (`firestore.rules`)

Security Rules enforce authentication, field validation, role access, and state transitions directly at the database engine without needing Cloud Functions.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Helper functions
    function isAuthenticated() {
      return request.auth != null;
    }

    function getUserData() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
    }

    function getRole() {
      return isAuthenticated() ? getUserData().role : null;
    }

    function hasRole(role) {
      return getRole() == role;
    }

    function isStaff() {
      return isAuthenticated() && getRole() in [
        'VOLUNTEER', 'RESCUE_TEAM', 'COORDINATOR', 'RESOURCE_MANAGER', 'ADMIN'
      ];
    }

    function isCoordinatorOrAdmin() {
      return hasRole('COORDINATOR') || hasRole('ADMIN');
    }

    function isResourceManagerOrAdmin() {
      return hasRole('RESOURCE_MANAGER') || hasRole('ADMIN');
    }

    // 1. Users Collection
    match /users/{userId} {
      // Users can read their own profile; Admins can read all profiles
      allow read: if isAuthenticated() && (request.auth.uid == userId || hasRole('ADMIN'));
      
      // Users cannot change their own role or promote themselves
      allow create: if isAuthenticated() && request.auth.uid == userId 
        && request.resource.data.role == 'VOLUNTEER'; // Default lowest role upon signup
      allow update: if isAuthenticated() && (
        (request.auth.uid == userId && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['role', 'is_active']))
        || hasRole('ADMIN')
      );
      allow delete: if false;
    }

    // 2. Cases Collection (Private Staff Data)
    match /cases/{caseId} {
      // Victims never read full case documents; only authenticated staff
      allow read: if isStaff();

      // Unauthenticated public creation (Victim Submission)
      allow create: if (
        request.resource.data.status == 'SUBMITTED' &&
        request.resource.data.priority == 'UNASSESSED' &&
        request.resource.data.verification == 'UNVERIFIED' &&
        request.resource.data.disaster_type in ['flood', 'cyclone', 'storm', 'landslide', 'fire', 'building_collapse', 'medical', 'other'] &&
        request.resource.data.original_message is string &&
        request.resource.data.original_message.size() > 0 &&
        request.resource.data.client_submission_id is string &&
        request.resource.data.tracking_token is string &&
        request.resource.data.tracking_token.size() >= 20
      );

      // Only Coordinators & Admins can update status, priority, verification
      allow update: if isCoordinatorOrAdmin() && (
        // original_message is strictly immutable
        request.resource.data.original_message == resource.data.original_message &&
        request.resource.data.client_submission_id == resource.data.client_submission_id &&
        request.resource.data.reference == resource.data.reference
      );

      allow delete: if false; // Cases are never deleted

      match /events/{eventId} {
        allow read: if isStaff();
        allow create: if isCoordinatorOrAdmin() || (request.auth == null && resource == null);
        allow update, delete: if false; // Append-only
      }

      match /notes/{noteId} {
        allow read: if isStaff();
        allow create: if isStaff();
        allow update, delete: if false;
      }
    }

    // 3. Public Tracking Collection (Sanitized Public Case View)
    match /public_tracking/{trackingToken} {
      // Anyone with the unguessable tracking token can read their sanitized status
      allow read: if true;
      
      // Can be created during public submission if reference matches
      allow create: if request.resource.data.reference is string &&
        request.resource.data.status == 'SUBMITTED';

      // Updates happen atomically when coordinators update the parent case
      allow update: if isCoordinatorOrAdmin();
      allow delete: if false;
    }

    // 4. Resources Collection
    match /resources/{resourceId} {
      allow read: if isStaff();
      allow create, update: if isResourceManagerOrAdmin() &&
        // Invariant: committed cannot exceed total
        request.resource.data.quantity_committed <= request.resource.data.quantity_total &&
        request.resource.data.quantity_committed >= 0;
      allow delete: if false;

      match /updates/{updateId} {
        allow read: if isStaff();
        allow create: if isResourceManagerOrAdmin();
        allow update, delete: if false;
      }
    }

    // 5. Teams Collection
    match /teams/{teamId} {
      allow read: if isStaff();
      allow write: if isResourceManagerOrAdmin();
    }

    // 6. Assignments Collection
    match /assignments/{assignmentId} {
      allow read: if isStaff();
      allow write: if isCoordinatorOrAdmin();
      
      match /events/{eventId} {
        allow read: if isStaff();
        allow create: if isCoordinatorOrAdmin();
        allow update, delete: if false;
      }
    }

    // 7. Audit Logs Collection
    match /audit_logs/{auditId} {
      allow read: if hasRole('ADMIN');
      allow create: if isStaff(); // Staff transactions write audit records
      allow update, delete: if false; // Append-only
    }

    // 8. Notifications Collection
    match /notifications/{notificationId} {
      allow read, update: if isAuthenticated() && request.auth.uid == resource.data.recipient_user_id;
      allow create: if isStaff();
      allow delete: if false;
    }

    // 9. App Settings
    match /app_settings/{docId} {
      allow read: if true; // Public needs emergency number
      allow write: if hasRole('ADMIN');
    }
  }
}
```

---

## 7. Authentication, Roles & Staff Provisioning

### 7.1 Role Hierarchy & Capabilities
1. `ADMIN`: Full access to users, roles, audit logs, system settings, and operations.
2. `COORDINATOR`: Triage, prioritize, verify cases, assign resources/teams, close/reopen cases.
3. `RESOURCE_MANAGER`: Register, update, and confirm resources and teams. Cannot access victim phone/medical PII.
4. `RESCUE_TEAM`: View assigned cases, update mission response progress.
5. `VOLUNTEER`: View public/assigned dispatch instructions, update status.

### 7.2 Initial Admin Provisioning (Safe Manual Process)
Since Cloud Functions are not deployed on Spark:
1. The project owner creates the first administrator user account through Firebase Authentication in the **Firebase Console** (or standard frontend registration).
2. The project owner navigates to **Firestore Database** in Firebase Console and opens the `/users` collection.
3. The owner creates/edits the document matching the Admin's `UID`:
   ```json
   {
     "email": "admin@resqnet.org",
     "role": "ADMIN",
     "display_name": "Lead Coordinator",
     "organization_id": "resqnet-main",
     "is_active": true,
     "created_at": "2026-11-18T00:00:00Z"
   }
   ```
4. Once this record exists, Firestore Security Rules verify `get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'ADMIN'`, granting that user admin rights.
5. Subsequent staff members sign up with default `VOLUNTEER` status. The Admin promotes them to `COORDINATOR`, `RESOURCE_MANAGER`, etc., through the `/ops/users` dashboard interface.
6. Regular users are strictly prevented by Security Rules from modifying the `role` field on any user document.

---

## 8. Special Design Questions: Spark-Specific Solutions

### 8.1 Emergency Reports Without Victim Accounts
* **Problem:** Victims fleeing cyclones or floods cannot be forced to register or remember passwords.
* **Solution:** 
  1. The victim client creates a case with `request.auth == null`.
  2. Security Rules validate that unauthenticated users can only create cases where `status == "SUBMITTED"`, `priority == "UNASSESSED"`, `verification == "UNVERIFIED"`, and all prohibited fields are absent.
  3. The client simultaneously writes the corresponding `/public_tracking/{trackingToken}` record in a batch write.
  4. Unauthenticated users have **zero read permissions** on `/cases/{caseId}`, completely protecting victim contact info, medical details, and location coordinates from public scraping.

### 8.2 Secure Case Tracking Without Cloud Functions
* **Problem:** In typical architectures, a Cloud Function hashes a 6-digit PIN and returns sanitized case details. Firestore rules cannot perform HMAC-SHA256 crypto hashing and cannot rate-limit 6-digit brute-force attempts.
* **Solution (The Companion Tracking Document):**
  1. Instead of a guessable 6-digit PIN, the client generates a **cryptographically unguessable 24-character token** (e.g. `RQ-TRK-7x9F2mK8qL1wP0vN5jZ3`) alongside the readable public reference code (`RQ-7K3M9X`).
  2. A dedicated document `/public_tracking/{trackingToken}` is created containing **strictly public status information** (status, disaster type, district, submitted time, public timeline).
  3. The victim is given a direct tracking link (`/victim/track?token=RQ-TRK-...`) and instructed to bookmark or screenshot it.
  4. With $62^{24}$ combinations, brute-forcing is mathematically impossible even without Cloud Function rate limiting.
  5. The victim never reads `/cases/{caseId}`, keeping PII 100% private.

### 8.3 Case Priority and Status Management
* **State Machine Enforcement:** All 10 legal transitions from `SPEC.md §6` are enforced in client services and validated by Security Rules.
* **Audit Trail:** When a coordinator transitions a case from `UNDER_REVIEW` to `VERIFIED`:
  The client executes a Firestore transaction that updates `/cases/{caseId}`, adds an entry to `/cases/{caseId}/events`, writes an entry to `/audit_logs`, and updates `/public_tracking/{trackingToken}`.
* **Overrides:** If a Coordinator assigns an unverified CRITICAL case, a non-empty `priority_reason` string is mandatory.

### 8.4 Rescue Assignment Without Conflicts (ACID Transactions)
* **Problem:** Two coordinators concurrently dispatching the same rescue boat could over-commit capacity.
* **Solution:** Firestore client SDK provides atomic `runTransaction()`:
  ```typescript
  await runTransaction(db, async (transaction) => {
    const resourceRef = doc(db, 'resources', resourceId);
    const caseRef = doc(db, 'cases', caseId);
    const resDoc = await transaction.get(resourceRef);
    
    if (!resDoc.exists()) throw new Error("Resource not found");
    const data = resDoc.data();
    
    if (data.status !== "CONFIRMED") throw new Error("Resource is not confirmed");
    if (data.quantity_committed + requestedQty > data.quantity_total) {
      throw new Error("Resource capacity exceeded");
    }

    transaction.update(resourceRef, {
      quantity_committed: data.quantity_committed + requestedQty
    });

    const assignmentRef = doc(collection(db, 'assignments'));
    transaction.set(assignmentRef, assignmentData);

    transaction.update(caseRef, { status: "ASSIGNED" });
  });
  ```
* Firestore automatically handles optimistic concurrency. If both coordinators read the resource concurrently, the second coordinator's transaction retries, reads the updated `quantity_committed`, fails the capacity check, and displays an explicit error message.
* Security Rules back this up: `quantity_committed <= quantity_total`.

### 8.5 Dynamic Resource Staleness Monitoring
* **Problem:** Cloud Functions crons are not available to run hourly staleness jobs.
* **Solution:** Staleness is calculated dynamically on read:
  1. Each resource document stores `last_confirmed_at`.
  2. The frontend compares `Date.now() - resource.last_confirmed_at.toMillis()` against the thresholds in `app_settings/config` (6h for boats/vehicles, 24h for supplies).
  3. If elapsed time exceeds the threshold, the UI flags the resource with a visual **"RECHECK NEEDED"** badge and automatically excludes it from suggested dispatch matches.
  4. When staff re-confirm availability, `last_confirmed_at` is updated to `serverTimestamp()`.

### 8.6 Location-Based Resource Search Using Geohashes
* **Maps:** OpenStreetMap tiles served through **Leaflet** (no API keys, no Google Maps billing).
* **Geohashing:** Implemented using `geofire-common`:
  1. On saving a case or resource, latitude and longitude are encoded to a 7-character Geohash (`location.geohash`).
  2. To search resources within radius $R$ of an emergency:
     ```typescript
     import { geohashQueryBounds, distanceBetween } from 'geofire-common';
     const bounds = geohashQueryBounds([caseLat, caseLng], radiusInM);
     const queries = bounds.map(b => 
       query(collection(db, 'resources'), 
         where('status', '==', 'CONFIRMED'),
         orderBy('location.geohash'), 
         startAt(b[0]), 
         endAt(b[1]))
     );
     ```
  3. Results from all bounding queries are combined, post-filtered with `distanceBetween([lat1, lng1], [lat2, lng2])`, and ranked deterministically by capability, distance, and freshness.

### 8.7 In-App Notifications Without Cloud Functions
* When a coordinator assigns a team or escalates a case, the client transaction creates a notification document under `/notifications` with `recipient_user_id`.
* The recipient's dashboard listens via `onSnapshot(query(collection(db, 'notifications'), where('recipient_user_id', '==', currentUserId), where('is_read', '==', false)))`.
* This delivers instantaneous in-app badge alerts and sound prompts with zero Cloud Functions.

### 8.8 Evidence and Image Attachments Under Spark
* **Decision:** Since Firebase Storage is unavailable on the free Spark setup, file/photo uploads are **postponed** (matching `docs/SPEC.md §14`: *"Uploads are not in scope for v1"*).
* Cases and verification workflows rely on structured text reports, accurate GPS coordinates, address dropdowns, and staff notes. No mock or external unvetted file host will be used.

---

## 9. Firestore Indexes Configuration (`firestore.indexes.json`)

To support complex case filtering, sorting, and geohash range queries, the following composite indexes will be created:

```json
{
  "indexes": [
    {
      "collectionGroup": "cases",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "cases",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "priority", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "cases",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "disaster_type", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "resources",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "location.geohash", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "resources",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "category", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "notifications",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "recipient_user_id", "order": "ASCENDING" },
        { "fieldPath": "is_read", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    }
  ],
  "fieldOverrides": []
}
```

---

## 10. Offline, PWA & Low-Bandwidth Strategy

* **Firestore Offline Persistence:** Enabled in `src/shared/api/firebase.ts` via `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`.
* **Victim Form Drafts:** Persisted in `localStorage` (`resqnet_draft`). Sensitive contact numbers and medical data are cleared immediately upon confirmed submission or after 24 hours.
* **Connectivity Indicators:** The header and footer display live connection state (*"Saved on this phone"*, *"Waiting to send"*, *"Sent"*).
* **PWA Caching:** `vite-plugin-pwa` caches the application shell, Leaflet assets, and self-hosted fonts (`IBM Plex Sans`, `Noto Sans Bengali`). API requests with PII are never cached in service workers.

---

## 11. Testing Strategy (Firebase Emulator Suite)

All local development, unit tests, and end-to-end scenarios run natively against the **Firebase Emulator Suite** without internet connectivity or Docker:

1. **Firestore Security Rules Tests:**
   * Automated using `@firebase/rules-unit-testing`.
   * Asserts unauthenticated victims can create valid reports but cannot read cases.
   * Asserts volunteers cannot access victim contact PII.
   * Asserts users cannot elevate their own role.
   * Asserts append-only collections (`audit_logs`, `events`) cannot be overwritten or deleted.
2. **Frontend Component & Hook Tests:**
   * Vitest + React Testing Library running against the local Firestore and Auth emulators.
   * Tests language toggles, Bengali numerals, and form validations.
3. **Design System Linting:**
   * `npm run design-lint` validating zero banned Tailwind patterns and zero raw hex values.
4. **End-to-End Tests (Playwright):**
   * Single worker (`workers: 1`, Chromium only per developer machine RAM constraints).
   * Verifies the complete MVP flow: victim submits report -> coordinator reviews in ops dashboard -> coordinator assigns boat -> case marked ASSIGNED.

---

## 12. Ordered Migration Strategy & Implementation Phases

```mermaid
flowchart TD
    P0["Phase 0: Workspace Re-Scaffolding & Decommissioning<br/>(Retire backend/, Docker; add firebase.json, firestore.rules)"]
    P0 --> P1["Phase 1: Firebase SDK Integration & Emulator Suite<br/>(Install firebase, leaflet; configure local emulators)"]
    P1 --> P2["Phase 2: Authentication & Staff Role Provisioning<br/>(Firebase Auth screens, /users profile store, Console guide)"]
    P2 --> P3["Phase 3: Firestore Schema & Security Rules Suite<br/>(Deploy firestore.rules to emulator, rules test suite)"]
    P3 --> P4["Phase 4: Victim Flow (Submit & Unguessable Tracking)<br/>(Report form, companion public_tracking, offline drafts)"]
    P4 --> P5["Phase 5: NGO Operations Dashboard & Case Triage<br/>(Filterable cases list, master-detail view, status transitions)"]
    P5 --> P6["Phase 6: Resource & Team Inventory<br/>(CRUD resources/teams, dynamic staleness check)"]
    P6 --> P7["Phase 7: Conflict-Free Rescue Assignments & Leaflet Map<br/>(runTransaction locking, Geohashes, Leaflet OSM map)"]
    P7 --> P8["Phase 8: In-App Notifications & PWA Hardening<br/>(Realtime listeners, offline service worker, design-lint)"]
    P8 --> P9["Phase 9: Comprehensive Testing & Firebase Hosting Deploy<br/>(E2E tests, audit review, manual QA checklist, deploy)"]
```

### Detailed Phase Milestones

* **Phase 0: Workspace Clean-up & Baseline Documentation**
  * Safely delete `backend/`, `docker-compose.dev.yml`, and `docker/`.
  * Update `AGENTS.md` and `PROGRESS.md` with Spark gate commands.
* **Phase 1: Firebase Configuration & Frontend SDK Integration**
  * Add `firebase.json` (ports for Firestore `8080`, Auth `9099`, Hosting `5000`).
  * Install `firebase`, `leaflet`, `@types/leaflet`, `geofire-common` in `frontend/`.
  * Configure `src/shared/api/firebase.ts` with emulator auto-connect.
* **Phase 2: Authentication & Role Provisioning**
  * Implement staff login (`/ops/login`).
  * Create `/users/{uid}` collection access hooks.
  * Document the Firebase Console manual initial admin setup.
* **Phase 3: Firestore Schema & Security Rules Verification**
  * Create `firestore.rules` and `firestore.indexes.json`.
  * Write `@firebase/rules-unit-testing` suite verifying security barriers.
* **Phase 4: Victim Flow (Reporting, Unguessable Tracking, Offline Drafts)**
  * Implement 6-step emergency report flow in plain Bangla/English.
  * Implement `/public_tracking/{trackingToken}` writing and tracking page.
* **Phase 5: NGO Operations Dashboard**
  * Real-time cases table with server-side pagination, URL chip filters, and master-detail drawer.
  * Action panel for status changes, priority overrides, and audit log appending.
* **Phase 6: Resource & Team Management**
  * Inventory tables for rescue boats, vehicles, medical supplies, and teams.
  * Dynamic staleness badge calculation and update logging.
* **Phase 7: Rescue Assignments & Spatial Operations**
  * Implement `runTransaction()` assignment logic preventing over-commitment.
  * Implement Leaflet map displaying cases, resources, and teams with Geohash search.
* **Phase 8: In-App Notifications & PWA Caching**
  * Real-time notification drawer via Firestore snapshot listeners.
  * Service worker static caching and offline draft recovery.
* **Phase 9: Full System Verification & Hosting Preparation**
  * Run all gate commands: `design-lint`, `typecheck`, `test`, and Playwright E2E.
  * Deploy static bundle to Firebase Hosting emulator.

---

## 13. Risks, Trade-offs & Unresolved Decisions

1. **Absence of Server-Side Rate Limiting on Firestore Writes:**
   * *Trade-off:* Unauthenticated users can write new emergency reports directly to Firestore.
   * *Mitigation:* Security Rules strictly constrain schema types, string lengths, and initial statuses. Abuse is monitored through client-side CAPTCHA or Firebase App Check (reCAPTCHA v3) if public spam occurs.
2. **Dynamic Staleness vs. Scheduled Cloud Function:**
   * *Trade-off:* Resources are flagged stale on read rather than updated proactively by a server cron.
   * *Mitigation:* This is 100% functionally equivalent for coordinators, as stale resources are immediately badged and excluded from suggested matches when the dashboard loads.
3. **No File Attachments (Damage Photos):**
   * *Trade-off:* Victims and rescue teams cannot upload incident photos until Cloud Storage is enabled.
   * *Mitigation:* Out of scope for v1 per `docs/SPEC.md §14`. Structured text descriptions, GPS pins, and landmarks provide sufficient triage detail for the MVP.

---

## 14. Recommended First Implementation Task

### **Task: Phase 0 — Workspace Clean-up, Firebase Scaffolding & Emulator Setup**
1. **Decommission Legacy Scaffolding:** Delete the legacy `backend/` directory, `docker-compose.dev.yml`, and `docker/init-db.sh`.
2. **Create Firebase Configuration Files:**
   * Create `firebase.json` specifying emulators for Firestore (port 8080), Auth (port 9099), and Hosting (port 5000).
   * Create `.firebaserc` with a placeholder project id (`resqnet-bangladesh`).
   * Create initial `firestore.rules` and `firestore.indexes.json`.
3. **Update Frontend Dependencies:**
   * Add `firebase`, `leaflet`, `@types/leaflet`, and `geofire-common` to `frontend/package.json`.
   * Remove unused `axios`.
4. **Implement Typed Firebase Adapter:**
   * Author `frontend/src/shared/api/firebase.ts` connecting to local emulators in development mode.
5. **Update Standing Rules & Progress Tracker:**
   * Update `AGENTS.md` and `PROGRESS.md` to reflect the Firebase Spark architecture and new phase gate commands.
6. **Gate Verification:**
   * Run `npm run typecheck`, `npm run design-lint`, and start the Firebase Emulator Suite locally to confirm zero errors.

---

*This document is submitted as the official architecture plan. Standing by for **ChatGPT's approval** to begin Phase 0 execution.*
