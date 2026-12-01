# 6. Unfinished, In-Progress & Planned Components (Design Specifications)

This chapter documents every unfinished, partially implemented, in-progress, planned, and unimplemented component of the complete ResQNet product so engineering and product stakeholders have an actionable specification without waiting for future phases to finish.

---

## 6.1 Unfinished & Partially Implemented Features

### 1. Multi-Step Mobile-First Victim Flow & Admin Location Cascade
- **Status:** `PARTIALLY IMPLEMENTED` (P4 Gap)
- **Intended Purpose:** Guide distressed citizens through one decision per screen on low-bandwidth mobile devices (`max-width: 480px`), accepting partial information rather than blocking submission when a victim lacks GPS or exact counts (`docs/SPEC.md §4`, `docs/DESIGN.md`).
- **Current State:** `ReportEmergencyPage.tsx` implements a single-page form with 11 district coordinate presets, manual lat/lng boxes, and required phone, location text, and description.
- **Dependencies:** `react-hook-form`, `zod`, `@hookform/resolvers` (already in `package.json`), Leaflet pin-picker widget, vetted Bangladesh Division → District → Upazila → Union JSON dataset.
- **Remaining Work:**
  1. Refactor `/report` into a 6-step wizard: (1) Disaster Type + verbatim `originalMessage`, (2) People Affected steppers + `"I don't know"`, (3) Help Needed multi-select + conditional `medical_details`, (4) Location (`GPS` with pre-prompt explanation, `MAP_PIN` draggable marker, or `ADDRESS_ONLY` cascade dropdowns), (5) Contact (`+880`/`01` + alternate), (6) Review & Submit.
  2. Support incomplete submissions requiring only `(disasterType OR description)` AND `(contact OR location)`—update `firestore.rules` `isValidNewCase` accordingly (currently allows empty `phone` only if `""`).
- **Architectural Considerations:** Never enforce continuous background GPS; record only a single fixed point with `source` and `accuracy_m`.

### 2. Full Case Detail Workspace, Notes, Pagination & Timeline (`/ops/cases/:id`)
- **Status:** `PARTIALLY IMPLEMENTED` (P5 Gap)
- **Intended Purpose:** Provide coordinators and rescue teams a dedicated master-detail view (`>=1280px` split pane) displaying verbatim report, demographic vulnerability breakdown, location accuracy badge, 3 independent visual indicators, full append-only event timeline, internal staff notes, and public-safe updates.
- **Current State:** `ReportsPage.tsx` uses a modal popup that updates status, priority, and verification, but does not read `cases/{id}/events`, does not implement `cases/{id}/notes`, subscribes to `/cases` and `/public_cases` without query `limit()`, and lacks URL-synced filters, pagination cursors, and keyboard shortcuts (`j`/`k`, `/`, `Enter`).
- **Dependencies:** `firestore.rules` rules for `cases/{id}/notes`, TanStack Query hooks or `onSnapshot` detail listeners, `cases/{id}/events` reader.
- **Remaining Work:**
  1. Add `cases/{caseId}/notes/{noteId}` rules (staff read/create, append-only) and UI panel separating internal notes from public-safe timeline updates.
  2. Implement bounded queries (`limit(25/50)` + `startAfter` cursors across `ReportsPage`, `MapPage`, and `dashboardService`), `"Needs attention"` default filter (`CRITICAL` or unverified+new or stale-assigned), and URL search-param synchronization.
  3. Add Emergency Override transition (`CRITICAL` case `SUBMITTED`/`UNDER_REVIEW` → `ASSIGNED` with mandatory `reason` and `FLAGGED` verification warning).

### 3. Operations Map Layers & Clustering
- **Status:** `PARTIALLY IMPLEMENTED` (P7 Gap)
- **Intended Purpose:** Unified spatial command view overlaying cases, confirmed resources, and team base locations (`docs/SPEC.md §8`, `docs/DESIGN.md`).
- **Current State:** `MapPage.tsx` renders only `/public_cases` priority-colored circular markers.
- **Dependencies:** `resources` lat/lng population (fixing hardcoded defaults in `ResourcesPage.tsx`), `teams` collection (P6), marker clustering plugin (`leaflet.markercluster`), accuracy-radius circles.
- **Remaining Work:**
  1. Add Resource layer (square markers) and Team Base layer (diamond markers) with toggleable layer controls.
  2. Render `ADDRESS_ONLY` or coarse locations as translucent accuracy circles instead of deceptive exact points, and display `"Map pin is not proof of verification"` inside the detail drawer.
  3. Add a dedicated `"Cases Without Coordinates"` side panel so non-geolocated reports are never silently dropped.

### 4. Multi-Role Staff RBAC & Admin Console (`/ops/users`, `/ops/settings`)
- **Status:** `PARTIALLY IMPLEMENTED` (P2/P3 Gap)
- **Intended Purpose:** Enforce least privilege across 5 NGO roles (`VOLUNTEER`, `RESCUE_TEAM`, `COORDINATOR`, `RESOURCE_MANAGER`, `ADMIN`) so resource managers manage boats/stock without viewing victim phone/medical PII, and rescue teams update only their assigned cases.
- **Current State:** `firestore.rules` and `userProfileService.ts` support only `citizen` and `coordinator`.
- **Dependencies:** `organizations/{orgId}`, `teams/{teamId}`, `app_settings/config`.
- **Remaining Work:**
  1. Extend `users/{uid}` schema with `organizationId`, `teamId`, `isActive` and allow `ADMIN` updates (blocking self-escalation and above-rank promotion in `firestore.rules`).
  2. Build `/ops/users` role management UI and `/ops/settings` staleness threshold configuration UI.

### 5. Offline Draft Persistence & PWA Hardening
- **Status:** `PARTIALLY IMPLEMENTED` (P8 Gap)
- **Intended Purpose:** Ensure victims on unstable 2G/3G networks during cyclones never lose report drafts and can retry idempotently without caching PII in service worker caches (`docs/SPEC.md §13`).
- **Current State:** Firestore IndexedDB persistence is active (`firebase.ts`); `vite-plugin-pwa` is installed but unconfigured; `localStorage` draft autosave (`resqnet_draft`) is not built.
- **Remaining Work:**
  1. Configure `VitePWA` in `vite.config.ts` to cache static JS/CSS/font/Leaflet shell assets **only** (never Firestore API responses).
  2. Implement `resqnet_draft` autosave with states `DRAFT` → `PENDING_SYNC` → `SUBMITTED` / `FAILED`, exponential retry with manual `"Retry now"`, and automatic purge of phone/medical details on confirmation or after 24 hours.
  3. Surface connectivity status (`"Saved on this phone"`, `"Waiting to send"`, `"Sent"`) in `AppShell`.

### 6. Demo Mode Isolation Cleanup & `/dev/styleguide`
- **Status:** `IN PROGRESS` (P1 / Release Hygiene)
- **Remaining Work:** Gate `DemoBanner.tsx` and `CoordinatorDashboardPage.tsx`'s demo notice on an explicit demo flag (`VITE_DEMO_MODE` or `app_settings/config.is_demo_mode`); create `/dev/styleguide` showcasing the 3 indicator systems (4-bar priority signal glyph, cool-neutral status dot chip, shield verification icon) and update `StatusBadge.tsx` + `AppShell.tsx` to match `docs/DESIGN.md`.

---

## 6.2 Planned Components (Design Specifications — Not Yet Built)

### P6: Teams & Members Management (`/ops/teams`)
- **Status:** `PLANNED`
- **Intended Purpose:** Track NGO field rescue squads and volunteer groups, their capabilities, operating areas, and fixed base coordinates (never continuous live GPS tracking).
- **Target Schema (`docs/FIREBASE_SPARK_ARCHITECTURE.md §5.6`):**
  - `teams/{teamId}`: `name`, `organizationId`, `leaderName`, `contactPhone`, `capabilities[]`, `operatingArea`, `baseLocation: { lat, lng, geohash }`, `isActive`, `lastConfirmedAt`.
  - `teams/{teamId}/members/{memberId}`: `name`, `phone`, `role`.
- **Security Rules:** Read by staff (`isStaff()`); write by `RESOURCE_MANAGER` or `ADMIN`. Never exposed on public endpoints.

### P6/P7: Dynamic Resource Staleness & Update History
- **Status:** `PLANNED`
- **Intended Purpose:** Prevent dispatchers from assigning outdated boats or depleted supplies during fast-moving floods when Cloud Function crons are unavailable on Spark.
- **Target Design:**
  1. Read thresholds from `app_settings/config` (`rescue_boat`: 6h, `vehicle`: 6h, `ambulance`: 6h, `rescue_team`: 6h, `shelter`: 12h, `supplies`: 24h).
  2. Compute `isStale = (Date.now() - resource.lastConfirmedAt.toMillis()) > thresholdMs` dynamically on read.
  3. Badge stale items `"RECHECK NEEDED"`, exclude them from suggested matches, and log every confirmation/edit to `resources/{id}/updates`.

### P7: Conflict-Free Rescue Assignments & Deterministic Spatial Matching
- **Status:** `PLANNED`
- **Intended Purpose:** Prevent two coordinators from concurrently over-committing the same rescue boat or stock, and rank candidate resources deterministically without AI (`docs/SPEC.md §7`, `docs/FIREBASE_SPARK_ARCHITECTURE.md §8.4, §8.6`).
- **Target Transaction Flow (`assignmentService.ts`):**
  ```
  runTransaction(db):
    1. Read resources/{resourceId} and cases/{caseId}
    2. Assert resource.status == "CONFIRMED" and !isStale
    3. Assert resource.quantityCommitted + qty <= resource.quantityTotal (else throw CONFLICT)
    4. Update resources/{resourceId}.quantityCommitted += qty
    5. Create assignments/{assignmentId} (status: "ACTIVE") + assignments/{id}/events
    6. Update cases/{caseId} & public_cases/{caseId} & public_tracking/{token} -> status: "ASSIGNED"
    7. Append cases/{caseId}/events & audit_logs & recipient notifications
  ```
- **Deterministic Matching Algorithm:**
  - Use `geofire-common` `geohashQueryBounds([caseLat, caseLng], radiusMeters)` to query `resources` where `status == 'CONFIRMED'`.
  - Post-filter with `distanceBetween()`, then score deterministically by (1) capability match with `helpNeeded`, (2) available quantity, (3) distance, (4) `lastConfirmedAt` freshness, (5) uncommitted availability, returning human-readable `reasons[]` chips (e.g., `"Rescue boat, 3.2 km away, confirmed 40 min ago, 1 of 1 available"`).

### P8: In-App Notifications System (`/ops/notifications`)
- **Status:** `PLANNED`
- **Intended Purpose:** Alert coordinators, resource managers, and rescue teams in real time on new critical cases, assignments, status changes, and recheck alerts using zero Cloud Functions.
- **Target Design:** Client transactions write to `/notifications/{id}` (`recipientUserId`, `title`, `body`, `link`, `eventType`, `isRead: false`, `createdAt`). `AppShell` subscribes via `onSnapshot` filtered by `recipientUserId == auth.uid` and `isRead == false`. Abstracted behind `NotificationChannel` interface with only `InAppChannel` implemented.

### P8: Analytics Reports, CSV Export & Audit Viewer (`/ops/reports`, `/ops/audit`)
- **Status:** `PLANNED`
- **Intended Purpose:** Operational reporting on disaster response turnaround and audit compliance (`docs/SPEC.md §11–12`).
- **Target Design:**
  - Date-filtered metrics: total cases, breakdown by type/priority/status, mean time to acknowledge (`SUBMITTED` → `UNDER_REVIEW`), mean time to assign, mean time to delivery, unresolved backlog, resource utilization.
  - Recharts visualizations styled strictly to `DESIGN.md` tokens, accompanied by the required disclaimer: *"Response times alone do not measure rescue effectiveness."*
  - CSV export utility sanitizing cells starting with `=`, `+`, `-`, `@` (prefixing `'`) to prevent spreadsheet formula injection.

---

## 6.3 Explicitly Not Implemented / Out-of-Scope Components

| Component | Status | Rationale |
| :--- | :--- | :--- |
| **Photo / File Evidence Uploads (`storage.rules`)** | **`NOT IMPLEMENTED`** | Firebase Cloud Storage is excluded on the Spark setup (`SPEC.md §14` & `FIREBASE_SPARK_ARCHITECTURE.md §8.8`); postponed beyond v1. |
| **SMS / WhatsApp / Email Gateways** | **`NOT IMPLEMENTED`** | External messaging costs money and requires server webhooks; only in-app notifications are in v1 scope. |
| **Continuous GPS Background Tracking** | **`NOT IMPLEMENTED`** | Explicitly prohibited by victim privacy and battery conservation requirements (`SPEC.md §4`). |
| **Server-Side Rate Limiting / App Check on Public Writes** | **`NOT IMPLEMENTED`** | Spark plan lacks Cloud Functions for HTTP rate-limiting; documented as a known trade-off (`FIREBASE_SPARK_ARCHITECTURE.md §13.1`) mitigable via Firebase App Check (reCAPTCHA v3). |
| **Legacy FastAPI / PostGIS Domain Routers & Alembic Migrations** | **`NOT IMPLEMENTED`** | Superseded by Firebase Spark; `backend/` and `docker/` remain on disk awaiting Phase 0 retirement cleanup. |
