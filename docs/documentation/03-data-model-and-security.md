# 3. Data Model, Firestore Schema & Security Architecture

## 3.1 Firestore Collections Overview (Implemented vs. Planned)

ResQNet uses Cloud Firestore's single default database (`asia-south1` or `us-central1` recommended for production). Below is the complete inventory of collections across the active codebase (`firestore.rules`) and planned Spark architecture (`docs/FIREBASE_SPARK_ARCHITECTURE.md §5`):

| Collection Path | Status | Access Model (`firestore.rules`) | Purpose |
| :--- | :--- | :--- | :--- |
| `/users/{uid}` | **`IMPLEMENTED`** | Read: Owner only (`isOwner(uid)`); Create: Owner only (`role == 'citizen'`, `request.time`); Update/Delete: `false`. | Authoritative user identity and role store. Prevents self-promotion. |
| `/cases/{caseId}` | **`IMPLEMENTED`** | Read: Coordinator OR `reporterUid == auth.uid`; Create: Public/Citizen (`isValidNewCase`); Update: Coordinator (`isValidCaseUpdate`); Delete: `false`. | Primary private emergency case record containing victim PII (`contact`, `medical_details`, exact `address_text`). |
| `/cases/{caseId}/events/{eventId}` | **`IMPLEMENTED`** | Read: Coordinator OR case owner; Create: Coordinator OR valid initial status event (`isValidCaseStatus(toState) && request.time`); Update/Delete: `false`. | Append-only audit timeline of case creation, status transitions, priority overrides, and verification updates. |
| `/public_cases/{caseId}` | **`IMPLEMENTED`** | Read: Public (`true`); Create: Valid projection (`isValidPublicCase`); Update: Coordinator; Delete: `false`. | Zero-PII public projection powering `DashboardPage`, `ReportsPage` (public view), and `MapPage`. |
| `/public_tracking/{trackingToken}` | **`IMPLEMENTED`** | `get`: Public (`true`); `list`: **`false`**; Create: Valid tracking doc; Update: Coordinator; Delete: `false`. | Unguessable 24-char Base62 companion document enabling victims to track status without authentication or PII exposure. |
| `/resources/{resourceId}` | **`IMPLEMENTED`** | Read: Public (`true`); Create/Update/Delete: Coordinator (`isCoordinator()`, `quantityCommitted <= quantityTotal`). | Relief asset inventory (`rescue_boat`, `ambulance`, `food`, `water`, etc.). |
| `/audit_logs/{logId}` | **`IMPLEMENTED`** | Read: Coordinator (`isCoordinator()`); Create: Coordinator (`actorId == auth.uid`, `request.time`); Update/Delete: `false`. | Immutable append-only compliance log for status, priority, and verification changes. |
| `/cases/{caseId}/notes/{noteId}` | **`PLANNED`** | Intended: Read/Create by staff (`isStaff()`); Update/Delete `false`. | Internal staff coordination notes and public-safe citizen updates. |
| `/resources/{resourceId}/updates/{updateId}` | **`PLANNED`** | Intended: Read by staff; Create by `RESOURCE_MANAGER` / `ADMIN`; Append-only. | Historical inspection and availability confirmation log per resource. |
| `/teams/{teamId}` (+ `members`) | **`PLANNED`** | Intended: Read by staff; Write by `RESOURCE_MANAGER` / `ADMIN`. | Rescue team rosters, capabilities, operating areas, and fixed base coordinates. |
| `/assignments/{assignmentId}` (+ `events`) | **`PLANNED`** | Intended: Read by staff; Write by `COORDINATOR` / `ADMIN` via `runTransaction()`. | Links cases to committed resources/teams with atomic capacity reservation. |
| `/notifications/{notificationId}` | **`PLANNED`** | Intended: Read/Update by `recipient_user_id`; Create by staff; Delete `false`. | Real-time in-app alerts via Firestore `onSnapshot` listeners. |
| `/organizations/{orgId}` | **`PLANNED`** | Intended: Read by staff; Write by `ADMIN`. | Partner NGO registry and verification status. |
| `/app_settings/config` | **`PLANNED`** | Intended: Read public/staff; Write by `ADMIN`. | Resource staleness thresholds (6h/12h/24h), 999 hotline config, demo toggle. |

> [!NOTE]
> **Catch-All Default Deny (`IMPLEMENTED`)**: Line 369 of `firestore.rules` enforces `match /{document=**} { allow read, write: if false; }`. Any unspecified or future collection is automatically blocked until explicit rules are added.

---

## 3.2 Entity-Relationship Diagram (Current & Planned Schema)

```mermaid
erDiagram
    USERS ||--o{ CASES : "reports (optional reporterUid)"
    USERS ||--o{ AUDIT_LOGS : "writes as actorId"
    CASES ||--|| PUBLIC_CASES : "projects zero-PII"
    CASES ||--|| PUBLIC_TRACKING : "exposes via 24-char token"
    CASES ||--o{ CASE_EVENTS : "appends"
    CASES ||--o{ CASE_NOTES : "contains (PLANNED)"
    CASES ||--o{ ASSIGNMENTS : "receives (PLANNED)"
    RESOURCES ||--o{ RESOURCE_UPDATES : "logs (PLANNED)"
    RESOURCES ||--o{ ASSIGNMENTS : "commits capacity (PLANNED)"
    ORGANIZATIONS ||--o{ TEAMS : "owns (PLANNED)"
    TEAMS ||--o{ TEAM_MEMBERS : "includes (PLANNED)"
    TEAMS ||--o{ ASSIGNMENTS : "dispatches (PLANNED)"

    USERS {
        string uid PK "Matches Auth UID"
        string displayName
        string email
        string photoURL "nullable"
        string role "citizen | coordinator (planned: 5 staff roles)"
        timestamp createdAt "server request.time"
        timestamp updatedAt "server request.time"
    }

    CASES {
        string id PK
        string reference "RQ-XXXXXX (no 0/1/I/O)"
        string clientSubmissionId "UUID v4"
        string trackingToken "24-char Base62"
        string disasterType "8 enum values"
        string originalMessage "Immutable verbatim text"
        string status "10-state FSM"
        string priority "UNASSESSED..CRITICAL"
        string priorityOrigin "SYSTEM | HUMAN"
        string verification "UNVERIFIED..FLAGGED"
        map location "lat(20-27), lng(88-93), source, district"
        map peopleAffected "total, children, elderly, disabled, medical_details"
        map contact "PII: name, phone(01[3-9]8d), alt"
        string reporterUid "nullable"
        boolean isDemo
    }

    PUBLIC_CASES {
        string id PK "Same as cases.id"
        string reference
        string disasterType
        string status
        string priority
        string verification
        number lat "nullable"
        number lng "nullable"
        string district
        string division
        string peopleAffectedCount
        boolean isDemo
    }

    PUBLIC_TRACKING {
        string trackingToken PK "24-char unguessable ID"
        string reference
        string status
        string disasterType
        string district "Generalized only"
        array timeline "status + client Timestamp.now()"
    }

    RESOURCES {
        string id PK
        string name
        string category "12 categories"
        number quantityTotal ">= 0"
        number quantityCommitted "0 <= committed <= total"
        string unit
        string status "CONFIRMED | RECHECK | UNAVAILABLE | ASSIGNED"
        map location "lat, lng, geohash, operatingArea"
        timestamp lastConfirmedAt
        string lastConfirmedBy
        string responsibleOrgId
        boolean isDemo
    }

    AUDIT_LOGS {
        string id PK
        string actorId "Must equal request.auth.uid"
        string actorEmail "Currently '' in client writes"
        string action "STATUS_CHANGE | PRIORITY_CHANGE | VERIFICATION_CHANGE"
        string entityType
        string entityId
        map before
        map after
        string reason
        timestamp timestamp "server request.time"
    }
```

---

## 3.3 Case Lifecycle State Machine (`IMPLEMENTED`)

Both `frontend/src/shared/types/case.ts` (`VALID_STATUS_TRANSITIONS`) and `firestore.rules` (`isValidStatusTransition`) enforce the exact 10-state transition graph:

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: "Victim Create (isValidNewCase)"
    SUBMITTED --> UNDER_REVIEW
    SUBMITTED --> REVIEW_REQUIRED
    SUBMITTED --> VERIFIED
    SUBMITTED --> CANCELLED: "Reason required in client"

    UNDER_REVIEW --> REVIEW_REQUIRED
    UNDER_REVIEW --> VERIFIED
    UNDER_REVIEW --> CANCELLED

    REVIEW_REQUIRED --> VERIFIED
    REVIEW_REQUIRED --> CANCELLED

    VERIFIED --> ASSIGNED
    VERIFIED --> CANCELLED

    ASSIGNED --> IN_PROGRESS
    ASSIGNED --> VERIFIED: "Assignment cancelled"
    ASSIGNED --> CANCELLED

    IN_PROGRESS --> ASSISTANCE_DELIVERED
    IN_PROGRESS --> ASSIGNED
    IN_PROGRESS --> CANCELLED

    ASSISTANCE_DELIVERED --> CLOSED: "Reason required in client"
    ASSISTANCE_DELIVERED --> REOPENED: "Reason required in client"

    CLOSED --> REOPENED: "Reason required in client"
    CANCELLED --> REOPENED: "Reason required in client"

    REOPENED --> UNDER_REVIEW
    REOPENED --> VERIFIED
    REOPENED --> CANCELLED
```

**Implemented vs. Planned Nuances in the State Machine & Client Services:**
- `firestore.rules` and `VALID_STATUS_TRANSITIONS` currently allow `SUBMITTED -> VERIFIED` directly (used by quick triage buttons in `CoordinatorDashboardPage.tsx`), whereas `docs/SPEC.md §6` originally required `SUBMITTED -> UNDER_REVIEW -> VERIFIED`.
- `SPEC.md §6` specifies an **Emergency Override** allowing a `COORDINATOR` to assign a `CRITICAL` case directly from `SUBMITTED` or `UNDER_REVIEW` without verification (setting a flag and mandatory reason). Currently `VERIFIED -> ASSIGNED` is the only path to `ASSIGNED` in `firestore.rules`; the emergency override transition is **`PLANNED`**.
- `isValidCaseUpdate()` in `firestore.rules` validates immutable identity fields (`id`, `reference`, `clientSubmissionId`, `trackingToken`, `reporterUid`, `createdAt`) and `updatedAt == request.time`, though `originalMessage` immutability is enforced in client convention rather than an explicit line in `isValidCaseUpdate()` (adding `after.originalMessage == before.originalMessage` to `firestore.rules` is recommended).
- In `caseService.ts`: initial `cases/{id}/events` entries write `actorId: user?.uid ?? "anonymous"`, `audit_logs` writes set `actorEmail: ""`, and `updateCaseStatus` reads `public_tracking/{token}` first so it can append `{ status, timestamp: Timestamp.now() }` to `timeline` (Firestore prohibits `serverTimestamp()` inside array elements).

---

## 3.4 Firestore Composite Indexes (`IMPLEMENTED`)

`firestore.indexes.json` defines **8 composite indexes** across `cases`, `public_cases`, and `resources`:

1. `cases`: `(status ASC, createdAt DESC)`
2. `cases`: `(priority ASC, createdAt DESC)`
3. `cases`: `(disasterType ASC, createdAt DESC)`
4. `cases`: `(reporterUid ASC, createdAt DESC)`
5. `public_cases`: `(status ASC, createdAt DESC)`
6. `public_cases`: `(priority ASC, createdAt DESC)`
7. `public_cases`: `(disasterType ASC, createdAt DESC)`
8. `resources`: `(category ASC, status ASC)`

**Planned Indexes Not Yet Added:**
- `resources`: `(status ASC, location.geohash ASC)` for `geofire-common` radius queries (`FIREBASE_SPARK_ARCHITECTURE.md §9`).
- `notifications`: `(recipient_user_id ASC, is_read ASC, created_at DESC)`.

---

## 3.5 Role-Based Access Control (Current vs. Planned Target)

### Current Implemented RBAC (2 Roles)

| Capability | Unauthenticated Public | `citizen` (Google Auth) | `coordinator` (Console-Promoted) |
| :--- | :--- | :--- | :--- |
| Submit emergency report (`/cases` + projections) | **Yes** (`isValidNewCase`) | **Yes** | **Yes** |
| Read `/public_cases` & `/resources` | **Yes** | **Yes** | **Yes** |
| Track single `/public_tracking/{token}` | **Yes** (`get` only; `list` denied) | **Yes** | **Yes** |
| Read own `/cases/{id}` (`reporterUid == uid`) | No | **Yes** | **Yes** (All cases) |
| Read `/users/{uid}` | No | Own doc only | Own doc only |
| Mutate case status, priority, verification | No | No | **Yes** |
| Create, update, delete `/resources` | No | No | **Yes** |
| Append & read `/audit_logs` | No | No | **Yes** |
| Trigger Cloudflare AI Advisory (`/api/analyze`) | No | No (`403`) | **Yes** |

### Planned Full Staff RBAC (`SPEC.md §10` — `PLANNED`)
The full product specification defines 5 staff roles: `VOLUNTEER`, `RESCUE_TEAM`, `COORDINATOR`, `RESOURCE_MANAGER`, and `ADMIN`, where `RESOURCE_MANAGER` manages resources/teams without seeing victim contact PII, `RESCUE_TEAM` sees only assigned cases, and only `ADMIN` assigns roles or views `audit_logs`.

---

## 3.6 Legacy Database Schema (`backend/` — `NOT IMPLEMENTED` / Retired)

The retired FastAPI scaffold in `backend/app/common/models.py` defined `TimestampMixin`, `BaseModel` (PostgreSQL `UUID` primary key), `DemoMixin`, and `OriginMixin` (`HUMAN` / `SYSTEM`). None of the `SPEC.md §3` PostgreSQL/PostGIS tables (`cases`, `case_locations` with `GEOGRAPHY(Point,4326)`, `assignments`, `audit_logs`, `ai_assessments`, etc.) or Alembic migrations were ever generated before the architecture pivoted to Firebase Spark.
