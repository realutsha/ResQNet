# ResQNet — Complete Product & Technical Manual
**Project:** ResQNet — Disaster Relief & Resource Coordination Platform for Bangladesh  
**Baseline Date:** November 30, 2026  
**Architecture:** React 18 + TypeScript + Firebase Spark (Auth, Firestore, Hosting) + Leaflet/OSM + Optional Cloudflare Worker AI Advisory Layer  
**Budget Constraint:** ৳0 Permanent Free-Tier Operation  

> **Scope Notice:** This consolidated manual documents the **entire ResQNet product**, explicitly tagging every capability as **`IMPLEMENTED`**, **`PARTIALLY IMPLEMENTED`**, **`IN PROGRESS`**, **`PLANNED`**, or **`NOT IMPLEMENTED`**. Unfinished and planned features are documented using architectural and design specifications rather than presented as existing runtime behavior.

## Table of Contents
1. [Product Vision, Invariants & System Architecture](#1-product-vision-invariants--system-architecture)
2. [Master Feature Inventory & Status Matrix](#2-master-feature-inventory--status-matrix)
3. [Data Model, Firestore Schema & Security Architecture](#3-data-model-firestore-schema--security-architecture)
4. [Frontend Application, UI Flows & Design System](#4-frontend-application-ui-flows--design-system)
5. [AI Advisory Layer, Edge Proxy & Safety Boundaries](#5-ai-advisory-layer-edge-proxy--safety-boundaries)
6. [Unfinished, In-Progress & Planned Components (Design Specifications)](#6-unfinished-in-progress--planned-components-design-specifications)
7. [Onboarding, Firebase/Emulator Setup, Testing, Free-Tier Limits & Deployment](#7-onboarding-firebaseemulator-setup-testing-free-tier-limits--deployment)
8. [Documentation Acceptance Audit & PDF Verification Report](#8-documentation-acceptance-audit--pdf-verification-report)

---

---

# 1. Product Vision, Invariants & System Architecture

## 1.1 Product Purpose & Operational Context

**ResQNet** is a Bangladesh-first disaster relief and emergency resource coordination platform designed for cyclones, floods, landslides, fires, structural collapses, and acute medical emergencies. It serves two distinct user populations across a unified web application:

1. **Affected Citizens / Victims (Public Surface):** Mobile-first emergency reporting and status tracking in plain, spoken-register Bangla (default) and English, requiring **zero account registration** and avoiding continuous GPS tracking.
2. **NGO Coordinators & Response Staff (Operations Surface):** Real-time triage, verification, priority assignment, relief inventory management, spatial incident awareness, and auditable dispatch coordination.

> [!CAUTION]
> **National Emergency 999 Invariant (`IMPLEMENTED`)**  
> ResQNet is **not** a replacement for Bangladesh's national emergency number **999**. Both `EmergencyNotice.tsx` (persistent footer) and `ReportEmergencyPage.tsx` / `LoginPage.tsx` display explicit warnings in Bangla (`৯৯৯`) and English (`999`) directing users in immediate life-threatening danger to call 999 directly.

---

## 1.2 Core Architectural Invariants

The following invariants are defined in `AGENTS.md`, `docs/SPEC.md`, and `docs/FIREBASE_SPARK_ARCHITECTURE.md`:

| Invariant | Enforcement Status | Mechanism in Repository |
| :--- | :--- | :--- |
| **Commit-Before-Success** | `IMPLEMENTED` | `caseService.createCase` awaits `writeBatch.commit()` before returning reference and tracking token. |
| **No Auto-Rejection** | `IMPLEMENTED` | Cases initialize as `SUBMITTED` / `UNASSESSED` / `UNVERIFIED`; no automated rejection path exists. |
| **Independent Triage Dimensions** | `IMPLEMENTED` | `priority`, `verification`, and `status` are separate fields updated via separate audited methods in `caseService.ts`. |
| **Append-Only History & Audit Logs** | `PARTIALLY IMPLEMENTED` | `cases/{id}/events` and `audit_logs` disallow client `update`/`delete` in `firestore.rules`. `updateCaseStatus`, `Priority`, `Verification` write both. Resource updates (`resources/{id}/updates`) and assignment events (`assignments/{id}/events`) are `PLANNED`. |
| **Reason Requirement on Overrides/Closures** | `PARTIALLY IMPLEMENTED` | Enforced in `caseService.ts` for `REOPENED`, `CANCELLED`, `CLOSED`, and priority overrides; **not** yet enforced in `firestore.rules` itself or for unverified `CRITICAL` emergency assignment override. |
| **Role-Elevation Prevention** | `IMPLEMENTED` | `firestore.rules` sets `allow update, delete: if false` on `users/{uid}` and locks `create` to `role == 'citizen'`. `roleService.ts` fails closed. |
| **Zero Public Victim PII** | `IMPLEMENTED` | Private `/cases/{id}` separated from sanitized `/public_cases/{id}` and `/public_tracking/{token}` (no name, phone, medical details, or street address). `allow list: if false` blocks tracking scraping. |
| **Conflict-Free Resource Assignment** | `PARTIALLY IMPLEMENTED` | `firestore.rules` enforces `quantityCommitted <= quantityTotal`; `runTransaction()` assignment workflow (`assignments` collection) is `PLANNED` (not yet built). |
| **No AI Auto-Decisions** | `IMPLEMENTED` | `workers/analyze` and `AiAdvisoryPanel.tsx` are strictly coordinator-triggered and advisory-only; AI output never writes to Firestore. |
| **Visible Demo Banner** | `PARTIALLY IMPLEMENTED` | `DemoBanner.tsx` renders visibly, and `isDemo` flags exist on schemas; however, `DemoBanner` currently renders unconditionally (`show = true`) even in live Firestore mode. |

---

## 1.3 Architectural Evolution (Three Historical Tracks)

Understanding ResQNet requires recognizing three distinct architectural stages present in the repository:

### Track A — Original Modular Monolith Specification (`docs/SPEC.md`, `backend/`, `docker/`)
- **Status:** `PARTIALLY IMPLEMENTED` (Decommissioning `PLANNED`)
- **Stack:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, PostgreSQL 16 + PostGIS 3, Argon2id sessions, Docker Compose.
- **Reality in Repo:** Only core app bootstrap (`main.py`, `config.py`, `database.py`, `security.py`, `common/models.py`, `cli.py`, `ai_interfaces/base.py`) and health tests exist; domain packages (`cases`, `resources`, `teams`, `assignments`, `notifications`, `analytics`, `audit`, `geo`, `auth`) contain empty `__init__.py` files. Pivoted away due to Windows Smart App Control C-extension blocks and local Docker requirements.

### Track B — Firebase Spark Serverless Architecture (`docs/FIREBASE_SPARK_ARCHITECTURE.md`, `frontend/`, `firestore.rules`)
- **Status:** `PARTIALLY IMPLEMENTED` (Core MVP paths `IMPLEMENTED`; advanced Ops modules `PLANNED`)
- **Stack:** React 18, TypeScript strict, Vite, Tailwind CSS, TanStack Query, Firebase Authentication, Cloud Firestore (no Cloud Functions, no Cloud Storage), Leaflet + OpenStreetMap, `geofire-common`.
- **Rationale:** Zero hosting cost (`৳0`), native IndexedDB offline cache, atomic `writeBatch` / `runTransaction`, companion `/public_tracking` document replacing Cloud Function PIN hashing, and Firebase Emulator Suite for local verification.

### Track C — AI-Optional Hybrid Extension (`workers/analyze/`, `ai-poc/`, `aiAdvisoryService.ts`)
- **Status:** `IMPLEMENTED` (Code & tests complete; Deployment `IN PROGRESS`)
- **Stack:** Standalone Cloudflare Worker (`POST /api/analyze`, `GET /health`) mediating between verified coordinators and Google Gemini Free Tier (`gemini-3.5-flash-lite`).
- **Context:** While `AGENTS.md` originally prohibited AI/LLM calls, Phases 1.1–2.5 introduced an isolated, zero-cost, coordinator-triggered advisory AI proxy after rejecting local Ollama (insufficient RAM) and frontend-direct API calls (key exposure). Core emergency reporting and coordination remain 100% deterministic if AI is unconfigured or unavailable.

---

## 1.4 High-Level System Architecture Diagram

```mermaid
flowchart TB
    subgraph Users["User Surfaces"]
        Victim["Citizen / Victim Browser\n(No Account Required\nBangla Default / English)"]
        Coord["Verified NGO Coordinator\n(Google Sign-In\n/users/{uid}.role == 'coordinator')"]
    end

    subgraph Frontend["Frontend SPA (React 18 + Vite + Tailwind + Leaflet)"]
        PublicPages["Public Routes:\n/, /report, /track, /map, /resources, /reports"]
        ProtectedPages["Guarded Ops Routes:\n/coordinator, /ops (RequireCoordinator)"]
        DemoEngine["Isolated Showcase Engine\n(demoDataService + localStorage)"]
        AiClient["aiAdvisoryService.ts\n(Strips PII fields before fetch)"]
    end

    subgraph Firebase["Firebase Spark Free Tier (৳0)"]
        Auth["Firebase Authentication\n(Google Provider)"]
        Rules["Firestore Security Rules\n(373 lines, RBAC + FSM + Schema)"]
        FS["Cloud Firestore\n/cases, /public_cases, /public_tracking,\n/resources, /users, /audit_logs"]
    end

    subgraph EdgeAI["Optional Advisory AI Layer (৳0, Not Yet Deployed)"]
        CF["Cloudflare Worker Proxy\nPOST /api/analyze\n1. RS256 JWKS Verify\n2. Coordinator Role Check\n3. ASCII + Bangla PII Redact\n4. Rate Limit + Schema Check"]
        Gemini["Google Gemini Free Tier\ngemini-3.5-flash-lite\n(Advisory JSON Only)"]
    end

    subgraph External["External Open Map Tiles"]
        OSM["OpenStreetMap Tile Server\ntile.openstreetmap.org"]
    end

    Victim --> PublicPages
    Coord --> PublicPages
    Coord --> ProtectedPages
    PublicPages -->|"Atomic writeBatch / Public Reads"| Rules
    ProtectedPages -->|"Coordinator Triage & CRUD"| Rules
    Rules --> FS
    Coord -->|"Sign In"| Auth
    ProtectedPages -->|"Optional Click: Analyze"| AiClient
    AiClient -->|"Bearer Firebase ID Token +\nSanitized Text Only"| CF
    CF -->|"Verify JWT via JWKS"| Auth
    CF -->|"Verify /users/{uid}"| FS
    CF -->|"Server Secret GEMINI_API_KEY"| Gemini
    PublicPages -.->|"Tile Requests"| OSM
    DemoEngine -.->|"Offline Showcase Fallback / Tests"| PublicPages
```

---

## 1.5 Deployment & Hosting Topology (Honest Pre-Deployment State)

| Target Layer | Configured Platform | Configuration File | Verified Status |
| :--- | :--- | :--- | :--- |
| **Static Web SPA** | Firebase Hosting (default alias `demo-resqnet` in `.firebaserc`; production target `resqnet-ce2e5`) | `firebase.json` (`public: frontend/dist`), `.firebaserc` | `IN PROGRESS` (Configured, **not deployed**) |
| **Alternative Static CDN** | Vercel (`frontend/`) | `frontend/vercel.json` (SPA rewrite) | `IN PROGRESS` (**Not deployed**; Vercel Hobby restricted to non-commercial/personal use) |
| **Database & Rules** | Cloud Firestore (single default DB) | `firestore.rules`, `firestore.indexes.json` | `IN PROGRESS` (Authored & statically audited; **not deployed**) |
| **AI Edge Proxy** | Cloudflare Workers (`resqnet-ai-proxy`) | `workers/analyze/wrangler.toml` (`resqnet-ce2e5`) | `IN PROGRESS` (Code & unit tests complete; **not deployed**; `ALLOWED_ORIGIN` still set to `http://localhost:5173`) |
| **Local Emulators** | Firebase Emulator Suite (Auth `9099`, Firestore `8080`, Hosting `5000`, UI `4000`) | `firebase.json` | `IN PROGRESS` (Java 21 Temurin + cached Firestore JAR present on host; live emulator run blocked inside sandboxed localhost execution) |

---

# 2. Master Feature Inventory & Status Matrix

Every functional capability across the ResQNet specification (`docs/SPEC.md`, `docs/DESIGN.md`, `docs/FIREBASE_SPARK_ARCHITECTURE.md`) and implemented repository modules is cataloged below with its exact verified status.

## 2.1 Summary Distribution

- **`IMPLEMENTED`**: Core Google authentication, fail-closed coordinator route guard, atomic dual-write case submission, unguessable tracking, live Firestore dashboards, basic case list & triage modal, resource CRUD, Leaflet incident map, bilingual `bn`/`en` UI, design linter, and standalone Cloudflare AI advisory proxy + UI panel.
- **`PARTIALLY IMPLEMENTED`**: 6-step victim intake wizard, full master-detail case page with notes & event history, multi-layer operations map, dynamic resource staleness, 5-role RBAC model, PWA/offline draft sync, and demo-mode isolation.
- **`IN PROGRESS`**: Live Firebase Emulator verification on an unrestricted host/CI runner, production deployments (Firebase, Vercel, Cloudflare Worker — none deployed), and `/dev/styleguide` UI parity.
- **`PLANNED`**: Teams & members CRUD, conflict-free `runTransaction()` resource assignment & Geohash matching, in-app notifications, analytics & formula-safe CSV reports, audit log viewer, settings console, and Playwright E2E suite.
- **`NOT IMPLEMENTED`**: Cloud Storage photo/evidence uploads, SMS/WhatsApp notifications, live GPS tracking, email/password auth, and legacy FastAPI/PostgreSQL domain endpoints.

---

## 2.2 Complete Feature-by-Feature Matrix

### A. Victim & Public Reporting Surface

| ID | Feature / Capability | Status | Current Implementation & Evidence | Intended Purpose, Dependencies & Remaining Work |
| :--- | :--- | :--- | :--- | :--- |
| **V-01** | Public Victim Dashboard & 999 Notice | **`IMPLEMENTED`** | `DashboardPage.tsx`, `EmergencyNotice.tsx` (`999` / `৯৯৯` banner), live `/public_cases` + `/resources` listeners (recent list limited to 5; aggregate stats subscribe to full collections). | Add dedicated `/victim` home variant from `SPEC.md §4` with 4 safety tips if separate mobile-first landing is desired, and bound aggregate queries to respect Spark read quotas. |
| **V-02** | Emergency Case Submission (Atomic Dual-Write) | **`IMPLEMENTED`** | `ReportEmergencyPage.tsx`, `caseService.createCase()` atomically writes `/cases`, `/public_cases`, `/public_tracking`, and `cases/{id}/events`. | Fully live; validates BD phone (`01[3-9]XXXXXXXX`) and BD bounding box (`lat 20–27`, `lng 88–93`). |
| **V-03** | 6-Step Mobile-First Victim Wizard | **`PARTIALLY IMPLEMENTED`** | Currently a single-screen form (`ReportEmergencyPage.tsx`) with 11 hardcoded district centroids and required phone/description/location. | **Intended:** 6-screen GOV.UK-style one-decision-per-screen flow with step indicator, back navigation, incomplete submission acceptance, people breakdown steppers (`children`, `elderly`, `disabled`, `medical_details`, `"unknown"`), and multi-select `helpNeeded`. **Deps:** Zod + React Hook Form schemas. |
| **V-04** | Browser GPS Capture & Bangladesh Admin Cascade | **`PARTIALLY IMPLEMENTED`** | Coordinates auto-fill from 11 district presets or manual lat/lng edit; `source` hardcoded to `"ADDRESS_ONLY"` and `division` set to selected `district`. | **Intended:** Explicit permission explanation -> `navigator.geolocation` capture (`GPS`) -> movable map pin (`MAP_PIN`), plus vetted `division -> district -> upazila -> union` dataset dropdowns. |
| **V-05** | Idempotent Submission & Client Retry | **`PARTIALLY IMPLEMENTED`** | `clientSubmissionId` (UUID v4) is generated per `createCase()` call (`caseService.ts:215`), but not persisted across retries or deduplicated on retry. | **Intended:** Generate `clientSubmissionId` on draft creation, persist in `localStorage`, handle `FAILED` -> `PENDING_SYNC` retries without duplicate Firestore cases. |
| **V-06** | Unguessable Public Case Tracking | **`IMPLEMENTED`** | `TrackCasePage.tsx`, `caseService.getPublicTracking()`, 24-char Base62 token, `allow get: if true; allow list: if false` in `firestore.rules`. Accepts `?token=` or `?id=`. | Zero-PII tracking active. Note: `TrackCasePage` renders a 5-stage stepper (`SUBMITTED`, `UNDER_REVIEW`, `VERIFIED`, `IN_PROGRESS`, `CLOSED`); `en.json` `track.subtitle` still mentions an "8-character Tracking ID" while the input asks for the 24-char token. |
| **V-07** | Victim Help Page (`/victim/help`) | **`NOT IMPLEMENTED`** | Route not present in `routes/index.tsx`. | **Planned (`SPEC.md §4`):** Dedicated offline-accessible safety tips, 999 guidance, and shelter/help instructions. |

---

### B. Authentication, Profiles & Role-Based Access Control

| ID | Feature / Capability | Status | Current Implementation & Evidence | Intended Purpose, Dependencies & Remaining Work |
| :--- | :--- | :--- | :--- | :--- |
| **A-01** | Google Sign-In & Session Persistence | **`IMPLEMENTED`** | `authService.ts` (`signInWithPopup` + `signInWithRedirect` fallback), `AuthContext.tsx`, `LoginPage.tsx`. | Operational; requires Google provider enabled and domains authorized in Firebase Console. |
| **A-02** | Email/Password Staff Auth | **`NOT IMPLEMENTED`** | `SPEC.md` & `FIREBASE_SPARK_ARCHITECTURE.md §2` specify Email/Password; actual build uses Google OAuth exclusively. | Add `signInWithEmailAndPassword` if NGOs require non-Google organizational credentials. |
| **A-03** | Immutable Citizen Profile Provisioning | **`IMPLEMENTED`** | `userProfileService.ts` (`runTransaction` create-if-missing), `firestore.rules` (`users/{uid}` locked to `role == 'citizen'` + `request.time`). | Zero self-promotion; existing coordinator profiles are preserved intact. |
| **A-04** | Fail-Closed Coordinator Route Guard | **`IMPLEMENTED`** | `roleService.ts` (4-invariant verification), `RequireAuth.tsx`, `RequireCoordinator.tsx`, `AccessDeniedPage.tsx`. | Verified by `routeProtection.test.ts` (15 tests) and `verify-mvp.mjs`. |
| **A-05** | 5-Role Staff Hierarchy (`VOLUNTEER`, `RESCUE_TEAM`, `COORDINATOR`, `RESOURCE_MANAGER`, `ADMIN`) | **`PARTIALLY IMPLEMENTED`** | `StaffRole` type defines all 5 values in `types/case.ts`, but `UserProfile.role` (`types/user.ts`) and `firestore.rules` only enforce 2 roles (`citizen` / `coordinator`). | **Remaining:** Expand `users/{uid}` schema with `organizationId`, `teamId`, `isActive`; update `firestore.rules` helper functions (`isStaff`, `isResourceManagerOrAdmin`, `hasRole('ADMIN')`) and route guards. |
| **A-06** | Staff Role Management UI (`/ops/users`) | **`PLANNED`** | No user management page or admin promotion service exists yet; coordinators are promoted manually in Firebase Console. | **Intended:** Admin-only `/ops/users` view allowing `ADMIN` to assign staff roles (cannot promote above own role) and toggle `isActive`, writing `audit_logs`. |

---

### C. NGO Operations Console & Case Lifecycle

| ID | Feature / Capability | Status | Current Implementation & Evidence | Intended Purpose, Dependencies & Remaining Work |
| :--- | :--- | :--- | :--- | :--- |
| **O-01** | Coordinator Dashboard (`/coordinator`, `/ops`) | **`IMPLEMENTED`** | `CoordinatorDashboardPage.tsx`, `dashboardService.ts` (KPIs, priority & status breakdown, urgent triage queue, quick status actions). | **Cleanup Needed:** Remove/gate the static `coordinator.demoNotice` banner (which currently states "Operating on browser local storage" even when wired to live Firestore). |
| **O-02** | Filterable Emergency Reports Table | **`IMPLEMENTED`** | `ReportsPage.tsx` (role-scoped subscription: coordinator=all `/cases`, citizen=own `/cases`, public=`/public_cases`; client-side search + status/priority/category filters). | Add query `limit()` / cursor pagination (`startAfter`), URL query-param filter sync, `"Needs attention"` default preset, date/district filters, and keyboard nav (`j`/`k`, `/`, `Enter`). |
| **O-03** | 10-State Case Lifecycle & Audit Trail | **`IMPLEMENTED`** | `VALID_STATUS_TRANSITIONS` enforced in `caseService.ts` and `firestore.rules` (`isValidStatusTransition`). `updateCaseStatus`, `Priority`, `Verification` atomically update `/cases`, `/public_cases`, `/public_tracking`, `events`, and `audit_logs`. | Enforce `reason` requirement inside `firestore.rules` for `CLOSED`/`CANCELLED`/`REOPENED`, populate `actorEmail` (currently `""`), and add explicit unverified-CRITICAL emergency assignment override flag. |
| **O-04** | Master-Detail Case View, Notes & Timeline (`/ops/cases/:id`) | **`PARTIALLY IMPLEMENTED`** | `ReportsPage.tsx` opens a modal showing basic fields, triage buttons, and `<AiAdvisoryPanel />`. | **Remaining:** Dedicated master-detail layout (`>=1280px` split pane), full `cases/{id}/events` timeline display, `cases/{id}/notes` internal staff notes + public-safe updates, and `peopleAffected` vulnerability breakdown (`children`, `elderly`, `disabled`, `medical_details`). |
| **O-05** | Analytics Charts & CSV Export (`/ops/reports`) | **`PLANNED`** | `recharts` is installed in `frontend/package.json` (`^2.12.3`), but zero chart components or CSV exports exist yet. | **Intended (`SPEC.md §12`):** Date-filtered metrics (mean time to acknowledge, assign, deliver), Recharts single-hue bar/trend charts, and formula-injection-safe CSV export (`= + - @` prefixing). |
| **O-06** | Audit Log Viewer & App Settings (`/ops/audit`, `/ops/settings`) | **`PLANNED`** | `audit_logs` writes are `IMPLEMENTED` and rules-protected, but no UI viewer exists; `app_settings/config` collection is not yet created or ruled. | **Intended:** Admin-only searchable `audit_logs` table and `app_settings/config` editor for resource staleness thresholds and emergency hotline config. |

---

### D. Resources, Teams, Assignments & Spatial Map

| ID | Feature / Capability | Status | Current Implementation & Evidence | Intended Purpose, Dependencies & Remaining Work |
| :--- | :--- | :--- | :--- | :--- |
| **R-01** | Relief Resource Inventory CRUD | **`IMPLEMENTED`** | `ResourcesPage.tsx`, `resourceService.ts` (create as `RECHECK`, confirm availability, edit total/committed/status/area, delete; enforces `0 <= committed <= total`). | Replace hardcoded Sylhet lat/lng (`24.8949, 91.8687`) and `"wh6"` geohash in `ResourcesPage.tsx` with real geocoding / `geofire-common` calculation. |
| **R-02** | Dynamic Resource Staleness Monitoring | **`PLANNED`** | `lastConfirmedAt` is stored on `/resources`, but no staleness threshold comparison or `"RECHECK NEEDED"` auto-badge exists in UI/service. | **Intended (`FIREBASE_SPARK_ARCHITECTURE.md §8.5`):** Compare `Date.now() - lastConfirmedAt` against `app_settings/config` thresholds (6h boats/vehicles/ambulances/teams, 12h shelters, 24h supplies), flag stale resources, and exclude from match suggestions. |
| **R-03** | Resource Update History Subcollection (`resources/{id}/updates`) | **`PLANNED`** | Not present in `resourceService.ts` or `firestore.rules`. | **Intended:** Append-only verification/inspection log written on every status or capacity update. |
| **R-04** | Teams & Members Management (`/ops/teams`) | **`PLANNED`** | `teams` collection specified in `SPEC.md §7` and `FIREBASE_SPARK_ARCHITECTURE.md §5.6`, not yet implemented in types, services, rules, or UI. | **Intended:** Team CRUD (`name`, `organizationId`, `leaderName`, `contactPhone`, `capabilities`, `operatingArea`, fixed `baseLocation`, `members` subcollection) managed by `RESOURCE_MANAGER` / `ADMIN`. |
| **R-05** | Conflict-Free Rescue Assignments (`runTransaction()`) | **`PLANNED`** | `assignments` collection not yet in `firestore.rules` or `src/shared/services/`. | **Intended (`SPEC.md §7`, `FIREBASE_SPARK_ARCHITECTURE.md §8.4`):** Atomic Firestore `runTransaction()` checking `status == "CONFIRMED"` and `quantityCommitted + qty <= quantityTotal`, incrementing committed count, creating `assignments` + `events` + `audit_logs`, and transitioning case to `ASSIGNED`; releasing quantity on completion/cancellation. |
| **R-06** | Deterministic Spatial Resource Matching | **`PLANNED`** | `geofire-common` (`^6.0.0`) is installed in `frontend/package.json` but unused in `src/`. | **Intended:** Client-side `geohashQueryBounds()` + `distanceBetween()` Haversine filtering, ranking candidates deterministically by capability fit, capacity, distance, freshness, and availability with explainable `reasons[]` chips. |
| **R-07** | Operations Map (`MapPage.tsx`) | **`PARTIALLY IMPLEMENTED`** | Leaflet + OSM map renders `/public_cases` circular priority markers, fly-to sidebar list, and priority/category filters. | **Remaining:** Add Resource (square) & Team (diamond) layers, marker clustering, translucent accuracy-radius circles for `ADDRESS_ONLY`/`MAP_PIN` cases, "cases without coordinates" side list, and `"pin is not proof of verification"` panel notice. |

---

### E. AI Advisory Layer (Coordinator-Triggered Extension)

| ID | Feature / Capability | Status | Current Implementation & Evidence | Intended Purpose, Dependencies & Remaining Work |
| :--- | :--- | :--- | :--- | :--- |
| **AI-01** | Cloudflare Worker AI Proxy (`workers/analyze/`) | **`IMPLEMENTED`** | `index.ts`, `auth.ts` (RS256 JWKS + Firestore `/users/{uid}` role verify), `pii.ts` (ASCII + Bangla digit redaction & 422 rejection), `gemini.ts`, `schema.ts`, `rateLimit.ts` (10 req/min/UID + 60s 429 breaker). | **Deployment `IN PROGRESS`:** Passes `tsc` and 19/19 unit tests in `workerProxy.test.ts`; **not deployed** (awaits updating `ALLOWED_ORIGIN` in `wrangler.toml`, `wrangler login`, `wrangler deploy`, and `wrangler secret put GEMINI_API_KEY`). |
| **AI-02** | Frontend Coordinator AI Advisory Panel | **`IMPLEMENTED`** | `aiAdvisoryService.ts`, `AiAdvisoryPanel.tsx`, integrated in `ReportsPage.tsx` and `CoordinatorDashboardPage.tsx` inside `isCoordinator` guards. | Verified by `aiAdvisoryIntegration.test.tsx` (4/4 tests); fails gracefully to manual assessment if `VITE_AI_PROXY_URL` is unset or proxy fails. |
| **AI-03** | Offline AI Evaluation & POC Suite (`ai-poc/`) | **`IMPLEMENTED`** | `gemini_poc.py`, `phase1_3_eval.py`, `phase1_4_eval.py`, `test_resqnet_ai.py`, synthetic datasets, and Phase 1.4–2.5 reports. | Standalone R&D/evaluation harness; not part of production bundle. |
| **AI-04** | Legacy FastAPI AI Interfaces (`backend/app/modules/ai_interfaces/`) | **`NOT IMPLEMENTED`** | `base.py` defines 5 abstract classes (`EmergencyExtractionService`, etc.) raising `AINotConfiguredError`. | Superseded by Cloudflare Worker advisory architecture; kept only in legacy `backend/`. |

---

### F. Notifications, Offline/PWA, Design System & Infrastructure

| ID | Feature / Capability | Status | Current Implementation & Evidence | Intended Purpose, Dependencies & Remaining Work |
| :--- | :--- | :--- | :--- | :--- |
| **N-01** | In-App Notifications (`notifications/{id}`) | **`PLANNED`** | No `notifications` collection, listener, or UI drawer exists in `frontend/` or `firestore.rules`. | **Intended (`FIREBASE_SPARK_ARCHITECTURE.md §8.7`):** `onSnapshot` unread query, notification bell/drawer in `AppShell`, and `NotificationChannel` / `InAppChannel` abstraction. |
| **N-02** | SMS / WhatsApp / External Push Channels | **`NOT IMPLEMENTED`** | Explicitly excluded from v1 (`SPEC.md §9`). | Future post-v1 external adapter behind `NotificationChannel` interface. |
| **P-01** | Firestore Offline IndexedDB Persistence | **`IMPLEMENTED`** | `firebase.ts` initializes `persistentLocalCache` with `persistentMultipleTabManager` and `memoryLocalCache` fallback. | Active in runtime; enables offline reads/queued writes for Firestore queries. |
| **P-02** | PWA Service Worker & Victim Draft Sync | **`PARTIALLY IMPLEMENTED`** | `vite-plugin-pwa` is in `devDependencies`, `index.html` has Bangla `<html lang="bn">`, i18n keys for `"Saved on this phone"` / `"Waiting to send"` / `"Sent"` exist in `locales/*.json`. | **Remaining:** Configure `VitePWA(...)` in `vite.config.ts`, manifest icons, static-only asset caching (no victim PII API caching), `localStorage` `resqnet_draft` autosave with 24h/post-submit PII purge, and visible connectivity pills in `AppShell`. |
| **D-01** | Design Tokens & Automated Design Linter | **`IMPLEMENTED`** | `tailwind.config.js`, `src/index.css`, `scripts/design-lint.mjs` (0 violations). | Note: Some minor `rounded-full` avatar/spinner shapes and `StatusBadge` fills (`bg-warning/20`, `bg-success/20`) differ slightly from `docs/DESIGN.md` cool-neutral outline chip specification. |
| **D-02** | `/dev/styleguide` & 3-Signal Glyphs | **`IN PROGRESS`** | `StatusBadge.tsx` renders colored text badges; `/dev/styleguide` route does not exist yet. | **Intended (`DESIGN.md`):** Dev-only `/dev/styleguide`, 4-bar priority signal glyph, shield verification icons (`shield-question`/`check`/`alert`), and 0px-radius keyboard-navigable ops tables. |
| **D-03** | Bilingual Localization (`bn` / `en`) + Bangla Digits | **`IMPLEMENTED`** | `src/locales/bn.json`, `src/locales/en.json` (100% key symmetry verified), `toBanglaDigits()`, `AppShell` language toggle. | Native-speaker review of `bn.json` flagged via `_review_note`. Minor untranslated English literals remain in `ResourcesPage.tsx` and `ReportsPage.tsx` modals. |
| **I-01** | Demo Mode Showcase Engine | **`IMPLEMENTED`** | `demoDataService.ts`, `DemoBanner.tsx`, `types/demo.ts`, `demoDataService.test.ts`. | **Needs Cleanup (`IN PROGRESS`):** `DemoBanner` (`show = true`) and `coordinator.demoNotice` render unconditionally even when connected to live Firestore; gate behind explicit `VITE_DEMO_MODE` flag. |
| **I-02** | Legacy FastAPI / PostgreSQL / Docker Scaffold | **`PARTIALLY IMPLEMENTED`** | `backend/` + `docker/` + `docker-compose.dev.yml` exist on disk; only health endpoints & base mixins exist. | **Action Planned (`FIREBASE_SPARK_ARCHITECTURE.md §4`):** Retire/remove once Firebase Spark phases are complete. |
| **I-03** | Firebase Emulator Verification & Deployment | **`IN PROGRESS`** | `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `vercel.json` exist; Java 21 JRE + cached Firestore JAR present on host; 184 Vitest tests & 162 MVP assertions pass. | **Gaps:** Live Firestore Emulator run could not bind port 4400 inside the restricted terminal sandbox (`rules.test.ts` fell back to static string checks; Scenarios 31–60 are always static string checks); Cloudflare/Vercel CLIs unauthenticated; **no production deployment executed**. |

---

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

---

# 4. Frontend Application, UI Flows & Design System

## 4.1 Tech Stack & Configuration (`IMPLEMENTED`)

- **Framework:** React `^18.2.0`, TypeScript `^5.2.2` (`strict` mode, zero `any`), Vite `^5.1.6` (`server.port = 5173`, `host = "127.0.0.1"` in `vite.config.ts`).
- **State & Forms:** `@tanstack/react-query` (`^5.28.4` provider in `App.tsx`, though pages currently subscribe directly via Firestore `onSnapshot` / service calls rather than `useQuery` wrappers), `react-hook-form` (`^7.51.1`) + `zod` (`^3.22.4`) installed in `package.json` for planned multi-step validation.
- **Routing:** `react-router-dom` (`^6.22.3`) in `frontend/src/routes/index.tsx`.
- **Maps & Icons:** `leaflet` (`^1.9.4`) with OpenStreetMap tiles, `lucide-react` (`^0.359.0`).
- **Charts & PWA (`PLANNED` integration):** `recharts` (`^2.12.3`) and `vite-plugin-pwa` (`^0.19.5`) are installed in `package.json` but not yet wired into UI pages or `vite.config.ts`.

---

## 4.2 Application Route Map

| Route Path | Component | Access Guard | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `DashboardPage` | Public | **`IMPLEMENTED`** | Live KPIs from `public_cases` + `resources`, recent 5 public cases (`limit: 5`). |
| `/reports` | `ReportsPage` | Public (Role-Scoped Data) | **`IMPLEMENTED`** | Coordinators see all `/cases`; citizens see own `/cases`; visitors see `/public_cases` (currently without query `limit()`). |
| `/report` | `ReportEmergencyPage` | Public | **`IMPLEMENTED`** | Single-screen emergency intake + atomic batch write + token confirmation. |
| `/map` | `MapPage` | Public | **`IMPLEMENTED`** | Leaflet OSM map of `/public_cases` with priority/category filters and fly-to list. |
| `/track` | `TrackCasePage` | Public | **`IMPLEMENTED`** | Token lookup (`?token=...` or `?id=...`) against `/public_tracking/{token}` + 5-stage progress stepper (`SUBMITTED`, `UNDER_REVIEW`, `VERIFIED`, `IN_PROGRESS`, `CLOSED`). |
| `/resources` | `ResourcesPage` | Public Read / Coordinator Write | **`IMPLEMENTED`** | Live `/resources` table; coordinator-gated Add, Edit, Confirm, Recheck, Delete. |
| `/login` | `LoginPage` | Public | **`IMPLEMENTED`** | Google Sign-In button, active profile & role badge, sign-out, 999 reminder. |
| `/access-denied` | `AccessDeniedPage` | Public | **`IMPLEMENTED`** | Clear non-coordinator denial notice with safe links back to `/`, `/report`, `/track`. |
| `/coordinator` | `CoordinatorDashboardPage` | `RequireCoordinator` | **`IMPLEMENTED`** | Fail-closed triage console, priority/status breakdown, urgent queue, AI panel. |
| `/ops` & `/ops/*` | `CoordinatorDashboardPage` / Redirect | `RequireCoordinator` | **`PARTIALLY IMPLEMENTED`** | `/ops` aliases `/coordinator`; `/ops/*` redirects to `/coordinator`. Dedicated sub-routes (`/ops/cases/:id`, `/ops/teams`, `/ops/assignments`, `/ops/reports`, `/ops/users`, `/ops/audit`, `/ops/settings`) are `PLANNED`. |
| `/dev/styleguide` | — | Dev Only | **`PLANNED`** | Required by `docs/DESIGN.md` for component review; not yet created. |
| `/victim/help` | — | Public | **`NOT IMPLEMENTED`** | Referenced in `docs/SPEC.md §4`; not yet created. |

---

## 4.3 Design System & Automated Linting (`docs/DESIGN.md`)

`frontend/tailwind.config.js` and `frontend/src/index.css` encode the binding design tokens:

| Token | Value | Usage |
| :--- | :--- | :--- |
| `navy-900` / `navy-700` / `navy-100` | `#0B1F3A` / `#17325C` / `#E6EBF3` | Top bar, primary structural surfaces, focus rings (`2px solid #0B1F3A`, `2px` offset). |
| `ink` / `ink-muted` / `ink-faint` | `#14202E` / `#566274` / `#7A8596` | High-contrast body text, metadata, captions. |
| `bg` / `surface` / `border` / `border-strong` | `#F3F4F6` / `#FFFFFF` / `#D5DAE1` / `#AEB7C4` | 1px bordered panels on neutral canvas. |
| `action-orange` | `#C2410C` | Primary emergency CTA (one dominant emergency action per screen). |
| `success` / `warning` / `critical` / `info` | `#1B6E3C` / `#A15C07` / `#B42318` / `#1D4F91` | Semantic status and alert borders. |
| Radii & Typography | `4px` (`DEFAULT`), `6px` (`panel`), `0px` (`none`); `IBM Plex Sans`, `Noto Sans Bengali`, `IBM Plex Mono` | Motion capped at `120ms` with `prefers-reduced-motion` override. |

### `npm.cmd run design-lint` (`frontend/scripts/design-lint.mjs`) — `IMPLEMENTED`
Scans all `.ts`, `.tsx`, `.js`, `.jsx`, `.json`, and `.css` files under `frontend/src/` and fails the build on:
- Banned rounded classes (`rounded-2xl`, `rounded-3xl`)
- Heavy shadows (`shadow-lg`, `shadow-xl`, `shadow-2xl`) and `backdrop-blur*`
- Gradient classes (`bg-gradient-*`, `from-*`, `via-*`, `to-*`), `text-transparent`, `animate-bounce`
- Off-palette colors (`indigo`, `violet`, `purple`, `fuchsia`)
- Unicode emoji characters (enforcing Lucide icons) and `lorem ipsum`
- Raw hex colors outside `.css` token definitions and `tailwind.config.js`

### Design Compliance Gaps (`PARTIALLY IMPLEMENTED` / `IN PROGRESS`)
Inspection of current components against `docs/DESIGN.md` identifies the following remaining visual refinements:
1. **Three Indicator Systems:** `StatusBadge.tsx` renders filled badges with warm warning/orange colors for `UNDER_REVIEW`/`IN_PROGRESS`, whereas `DESIGN.md` specifies: (a) Priority = 1–4 bar signal glyph + left row border, (b) Status = cool-neutral outlined chip with small dot, (c) Verification = un-filled `shield-question` / `shield-check` / `shield-alert` icon + text.
2. **Ops Layout Structure:** `AppShell.tsx` currently uses a horizontal top navbar (`h-14` = 56px) rather than `DESIGN.md`'s 48px top bar + 208px collapsible left sidebar + master-detail split on `/reports` at `>=1280px`.
3. **Font Self-Hosting:** `tailwind.config.js` references `'IBM Plex Sans'`, `'Noto Sans Bengali'`, and `'IBM Plex Mono'`, but local `@font-face` / `.woff2` subset font files are not yet bundled under `frontend/public/` or `src/assets/`.

---

## 4.4 Internationalization (`bn` / `en`) & Localization Audit (`IMPLEMENTED`)

- **Configuration (`frontend/src/shared/i18n/index.ts`):** Defaults to Bangla (`"bn"`), persists choice in `localStorage` (`resqnet_language`), updates `<html lang="...">`, and exposes `toBanglaDigits(num, locale)` converting `0-9` to `০-৯`.
- **Symmetry:** `verify-mvp.mjs` verifies 100% key parity across `src/locales/bn.json` (237 lines, marked with `_review_note` for native-speaker review) and `src/locales/en.json` (236 lines).
- **Known Residual Gaps:**
  - A few secondary labels in `ReportEmergencyPage.tsx` (e.g., `"District"`, `"Latitude (Auto-filled / GPS)"`, `"Public Case Reference"`), `ReportsPage.tsx` (`"Verification:"`, `"Open Public Tracking View"`), and `ResourcesPage.tsx` (`"Add New Resource"`, `"Edit Resource"`, category dropdown options) use inline English strings rather than `t(...)` keys and should be migrated to `bn.json`/`en.json`.
  - `en.json` `track.subtitle` still references an `"8-character Tracking ID (e.g. RQ-7K3M9X)"`, whereas `TrackCasePage.tsx` queries `/public_tracking/{trackingToken}` using the 24-character token.

---

## 4.5 Demo Showcase Engine (`IMPLEMENTED` — Isolation Cleanup `IN PROGRESS`)

`demoDataService.ts` seeds 7 realistic Bangladesh disaster scenarios (`RQ-7K3M9X` Feni flood, `RQ-4D8N2Y` Sylhet water crisis, `RQ-9P1W6V` Kurigram embankment breach, `RQ-3B5E8K` Dhaka fire, `RQ-6H9Q2L` Sitakunda landslide, `RQ-8M4T7J` Sunamganj medical, `RQ-2V5X8P` Teknaf cyclone) and 6 demo resources in `localStorage`.

> [!WARNING]
> **Observed UI Discrepancy:** While all active pages (`DashboardPage`, `ReportsPage`, `ReportEmergencyPage`, `TrackCasePage`, `MapPage`, `ResourcesPage`, `CoordinatorDashboardPage`) read and write live **Cloud Firestore**, `AppShell.tsx` still renders `<DemoBanner />` unconditionally (`show = true`), and `CoordinatorDashboardPage.tsx` displays `t("coordinator.demoNotice")` claiming operations run on browser local storage. Gating these banners behind an explicit demo-mode flag (`VITE_DEMO_MODE` or `app_settings/config.is_demo_mode`) is queued as part of UI cleanup.

---

# 5. AI Advisory Layer, Edge Proxy & Safety Boundaries

## 5.1 Architectural Role & Policy Context

Originally, `AGENTS.md` and `docs/SPEC.md §15` prohibited live AI calls and specified only abstract `NotConfiguredProvider` seams (`backend/app/modules/ai_interfaces/base.py`). During Phases 1.1–2.5 (`ai-poc/` and `workers/analyze/`), the project added an **optional, strictly isolated, coordinator-triggered AI advisory layer** built to operate at **৳0** permanent cost while preserving 100% deterministic fallback.

**Non-Negotiable Safety Principles (`IMPLEMENTED`):**
1. **Zero AI on Citizen Path:** Citizens never trigger or wait on AI during `/report` or `/track`.
2. **Coordinator-Only & Advisory-Only:** Only verified coordinators (`users/{uid}.role === "coordinator"`) can invoke AI. Results render in an advisory panel and **never** automatically write `priority`, `status`, `verification`, or assignments to Firestore.
3. **Zero Secrets in Frontend:** `GEMINI_API_KEY` exists solely as a Cloudflare Worker secret (`wrangler secret put GEMINI_API_KEY`), never in `VITE_*` variables.
4. **Strict PII Exclusion:** Client omits `contact`, `medical_details`, and `address_text`; Worker redacts PII before calling Google's unpaid Gemini Free Tier (`gemini-3.5-flash-lite`) and rejects uncertain redactions (`HTTP 422`).

---

## 5.2 Cloudflare Worker Proxy (`workers/analyze/` — `IMPLEMENTED`, Deploy `IN PROGRESS`)

The standalone Worker exposes `GET /health`, `OPTIONS *`, and `POST /api/analyze` (`workers/analyze/src/index.ts`), executing an 8-stage security pipeline:

```mermaid
sequenceDiagram
    actor C as Verified Coordinator
    participant UI as AiAdvisoryPanel.tsx
    participant Svc as aiAdvisoryService.ts
    participant W as CF Worker (/api/analyze)
    participant Auth as Google JWKS + Firestore REST
    participant Gem as Gemini API (gemini-3.5-flash-lite)

    C->>UI: Click "Analyze with AI"
    UI->>Svc: analyzeCaseDescription(caseItem, user, isCoordinator)
    Note over Svc: Guards isCoordinator; omits contact,<br/>medical_details, address_text; 12s timeout
    Svc->>W: POST /api/analyze (Bearer Firebase ID Token)
    W->>Auth: Verify RS256 JWT via cached JWKS
    W->>Auth: GET /users/{uid} (with caller Bearer token)
    Auth-->>W: Confirm role == "coordinator" (else 403)
    W->>W: checkRateLimit(uid) [10/min/UID, 60s breaker]
    W->>W: sanitizeAndRedactDescription() [ASCII + Bangla digits]
    alt Residual PII detected or <10 non-PII chars
        W-->>Svc: 422 PII_REDACTION_UNCERTAIN / INSUFFICIENT_NON_PII_TEXT
    else Clean sanitized text
        W->>Gem: POST :generateContent (temp=0.1, JSON, 10s timeout)
        Gem-->>W: Raw JSON
        W->>W: validateAndBuildAdvisoryResponse() [No extra keys, no PII/coords]
        W-->>Svc: 200 AdvisoryAnalysisResponse (advisory: true)
        Svc-->>UI: Render advisory card (Human retains authority)
    end
```

### Worker Module Breakdown

| File | Responsibility | Key Safeguards |
| :--- | :--- | :--- |
| `src/index.ts` | Request router, CORS, 4 KB payload cap, error mapping | Maps upstream/schema/rate-limit errors to `SAFE_UNAVAILABLE_MESSAGE`. |
| `src/auth.ts` | RS256 JWT signature check via Google JWKS + WebCrypto; Firestore REST role check | Validates `alg == RS256`, `iss`, `aud`, `exp`, `iat`, `auth_time`, `sub`; verifies `/users/{uid}.role === "coordinator"`. |
| `src/pii.ts` | Input sanitization, prompt injection filtering, PII redaction | Normalizes Bangla digits (`০-৯` → `0-9`), strips HTML/`<script>`, filters injection phrases, redacts BD phones (`013–019`), 10–17 digit NIDs, emails, self-reported names/addresses; throws `422` on residual indicators. |
| `src/rateLimit.ts` | Per-coordinator sliding window + global circuit breaker | Max `10` requests/min/UID; opens global `60s` circuit breaker (`429`) if Gemini returns `429`. *(In-memory per Worker isolate.)* |
| `src/gemini.ts` | Upstream Gemini REST client | Wraps input in `<EMERGENCY_DESCRIPTION>` data delimiters; `temperature: 0.1`, `responseMimeType: "application/json"`, `10s` `AbortController` timeout. |
| `src/schema.ts` | Strict JSON response validator | Enforces exact 8 keys, valid enums, non-negative integer casualty count (`unknown` provenance prohibited if non-null), rejects output containing BD phones, emails, or Bangladesh coordinates (`20–27, 88–93`), injects mandatory advisory warning. |
| `wrangler.toml` | Worker environment config | `FIREBASE_PROJECT_ID = "resqnet-ce2e5"`, `GEMINI_MODEL = "gemini-3.5-flash-lite"`, `ALLOWED_ORIGIN = "http://localhost:5173"` *(must update before prod deploy)*. |

---

## 5.3 HTTP API Contracts & Authentication Specification (`workers/analyze/`)

### 1. CORS & Transport Rules
- **Allowed Methods:** `GET`, `POST`, `OPTIONS` (`OPTIONS` returns `204` with `Access-Control-Max-Age: 86400`).
- **Allowed Headers:** `Content-Type, Authorization`.
- **Origin Policy:** Compares request `Origin` against `env.ALLOWED_ORIGIN` (default `"http://localhost:5173"`); echoes `Origin` only if `ALLOWED_ORIGIN === "*"` or exact match, otherwise sets `Access-Control-Allow-Origin: <ALLOWED_ORIGIN>` and `Vary: Origin`.
- **Route Matching:** Any method/path other than `OPTIONS`, `GET /health`, or `POST /api/analyze` returns `404` `{ "error": true, "code": "NOT_FOUND", "message": "Endpoint not found." }`.

### 2. Health Check — `GET /health` (Unauthenticated)
- **Response (`200 OK`, `application/json`):**
  ```json
  {
    "ok": true,
    "service": "resqnet-ai-proxy",
    "aiConfigured": true,
    "model": "gemini-3.5-flash-lite"
  }
  ```

### 3. Authentication & Authorization (`POST /api/analyze`)
Every `POST /api/analyze` request must pass two live checks in `workers/analyze/src/auth.ts`:
1. **Firebase ID Token Verification (RS256 via WebCrypto):**
   - Requires `Authorization: Bearer <idToken>` header.
   - Fetches Google JWK keys from `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` (in-memory cache honoring `Cache-Control: max-age=...`, minimum 60s, default 3600s).
   - Verifies `header.alg === "RS256"`, `header.kid` present in JWKS, `RSASSA-PKCS1-v1_5` SHA-256 signature, `iss === "https://securetoken.google.com/<FIREBASE_PROJECT_ID>"`, `aud === <FIREBASE_PROJECT_ID>`, `exp > now`, `iat <= now + 60`, `auth_time <= now + 60` (if present), and non-empty `sub` (`<= 128` chars).
2. **Authoritative Firestore Coordinator Role Verification:**
   - Queries `https://firestore.googleapis.com/v1/projects/{projectId}/databases/(default)/documents/users/{uid}` forwarding the caller's `Authorization: Bearer <idToken>` header.
   - Requires HTTP `200`, `fields.role.stringValue === "coordinator"`, and (`!docUid || docUid === uid`).
   - *Emulator Note:* `auth.ts` targets Google's live JWKS and Firestore REST endpoints; it does not connect to local Auth/Firestore Emulators.

### 4. Request Contract — `POST /api/analyze`
- **Body Size Cap:** Raw request text must be `<= 4096` bytes (`400 PAYLOAD_TOO_LARGE`).
- **Request JSON (`AnalyzeRequestBody`):**
  ```json
  {
    "caseId": "case_abc123",
    "description": "Flood water rising fast near school road, 3 people stranded.",
    "languageHint": "en"
  }
  ```
  - `caseId` (`string`, required): Must match `/^[A-Za-z0-9_-]{3,64}$/`.
  - `description` (`string`, required): Normalized and stripped of HTML/control chars; must be `1..1500` chars before redaction and retain `>= 10` non-PII characters after redaction.
  - `languageHint` (`string`, optional): `"bn" | "en" | "banglish" | "mixed"`. *(Note: `aiAdvisoryService.ts` currently sends `{ caseId, description }` only.)*

### 5. Success Response Contract (`200 OK` — `AdvisoryAnalysisResponse`)
```json
{
  "advisory": true,
  "model": "gemini-3.5-flash-lite",
  "suggested_category": "flood",
  "category_provenance": "stated",
  "suggested_taxonomy": {
    "resqnet_category": "flood",
    "urgency_recommendation": "HIGH",
    "urgency_provenance": "inferred"
  },
  "extracted_casualty_count": {
    "value": 3,
    "provenance": "stated"
  },
  "incident_summary": "Flood water rising near school road with 3 people stranded.",
  "missing_information": ["Exact district and upazila"],
  "uncertainty_indicators": [],
  "safety_warnings": [
    "Advisory only. Human coordinator must verify before priority or dispatch."
  ]
}
```
- **Allowed Enums:**
  - `suggested_category` / `resqnet_category`: `"flood" | "cyclone" | "storm" | "landslide" | "fire" | "building_collapse" | "medical" | "other" | "UNKNOWN"`
  - `urgency_recommendation`: `"LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNKNOWN"`
  - `category_provenance` / `urgency_provenance` / `extracted_casualty_count.provenance`: `"stated" | "inferred" | "unknown"`
- **Schema Rules:** `extracted_casualty_count.value` must be `null` or a non-negative integer, and if non-null its `provenance` cannot be `"unknown"`. All output strings are rejected (`502 AI_SCHEMA_INVALID`) if they contain Bangladesh phone numbers, email addresses, or coordinate pairs (`20–27, 88–93`).

### 6. Complete Error Contract (`ProxyErrorResponse`)
All non-2xx responses return `{ "error": true, "code": "<ERROR_CODE>", "message": "<MESSAGE>" }`:

| HTTP Status | Error `code` Values | Trigger Condition |
| :---: | :--- | :--- |
| **`400`** | `PAYLOAD_TOO_LARGE`, `INVALID_JSON`, `INVALID_CASE_ID`, `INVALID_INPUT`, `EMPTY_DESCRIPTION`, `INPUT_TOO_LARGE`, `INPUT_ERROR` | Body `> 4096` bytes, malformed JSON, invalid `caseId`, missing/empty description, or `> 1500` chars. |
| **`401`** | `AUTH_MISSING`, `AUTH_INVALID_FORMAT`, `AUTH_DECODE_FAILED`, `AUTH_INVALID_ALG`, `AUTH_UNKNOWN_KID`, `AUTH_INVALID_SIGNATURE`, `AUTH_INVALID_ISS`, `AUTH_INVALID_AUD`, `AUTH_EXPIRED`, `AUTH_INVALID_IAT`, `AUTH_INVALID_AUTH_TIME`, `AUTH_INVALID_SUB`, `AUTH_REVOKED`, `AUTH_ERROR` | Missing/malformed Bearer token, invalid RS256 signature, expired/invalid claims, or Firestore `401` revoked session. |
| **`403`** | `ROLE_UNVERIFIED`, `FORBIDDEN_NOT_COORDINATOR` | Firestore `/users/{uid}` lookup non-OK (non-401) or `role !== "coordinator"`. |
| **`404`** | `NOT_FOUND` | Unknown path or HTTP method. |
| **`422`** | `PII_REDACTION_UNCERTAIN`, `INSUFFICIENT_NON_PII_TEXT` | Residual `@`, `+880`, or `phone:`/`ফোন:` patterns remain after redaction, or `< 10` non-PII chars left. |
| **`429`** | `COORDINATOR_RATE_LIMIT`, `CIRCUIT_OPEN`, `GEMINI_RATE_LIMIT` | `> 10` req/min for `uid`, active `60s` global breaker, or upstream Gemini `429` (trips breaker). Returns `SAFE_UNAVAILABLE_MESSAGE`. |
| **`502`** | `GEMINI_EMPTY_RESPONSE`, `AI_SCHEMA_INVALID` | Upstream returned empty candidate text or violated strict 8-key schema / leaked PII/coords. Returns `SAFE_UNAVAILABLE_MESSAGE`. |
| **`503`** | `AI_NOT_CONFIGURED`, `GEMINI_MODEL_UNAVAILABLE`, `GEMINI_UPSTREAM_ERROR`, `GEMINI_NETWORK_ERROR`, `AI_UNAVAILABLE` | Missing `GEMINI_API_KEY`, upstream `404` model error, upstream HTTP failure, or network error. Returns `SAFE_UNAVAILABLE_MESSAGE`. |
| **`504`** | `GEMINI_TIMEOUT` | Upstream Gemini call exceeded `10,000 ms` `AbortController` timeout. Returns `SAFE_UNAVAILABLE_MESSAGE`. |

> [!NOTE]
> **In-Isolate Rate-Limit Scope:** `rateLimit.ts` stores `userTimestamps` and `circuitOpenUntilMs` in Worker isolate memory (no Durable Objects or KV). It enforces limits cleanly within a warm edge isolate and passes surge tests (`workerProxy.test.ts`), but state resets on isolate cold-starts or across separate Cloudflare edge PoPs.

---

## 5.4 Frontend Integration (`aiAdvisoryService.ts` & `AiAdvisoryPanel.tsx` — `IMPLEMENTED`)

- **Activation:** Controlled by `VITE_AI_PROXY_URL`. If unset/blank or `description.trim().length < 10`, `aiAdvisoryService.analyzeCaseDescription()` rejects immediately with `AI_UNAVAILABLE_MESSAGE` (`"AI analysis temporarily unavailable. Continue with manual assessment."`) without making any network request.
- **Error Handling & Timeout:** Uses a `12,000 ms` `AbortController` timeout. Any non-2xx HTTP error, invalid JSON shape, or network error maps uniformly to `AI_UNAVAILABLE_MESSAGE` in the UI warning banner (`role="status"`).
- **Component Visibility:** `AiAdvisoryPanel` returns `null` if `!isCoordinator || !user`, ensuring citizens and unauthenticated visitors never see or trigger AI controls.
- **UI Locations:** Rendered inside the triage modal in `ReportsPage.tsx` and on urgent case cards in `CoordinatorDashboardPage.tsx`.
- **Kill-Switch:** Removing `VITE_AI_PROXY_URL` or deleting `GEMINI_API_KEY` from Cloudflare immediately disables the AI layer with zero disruption to core ResQNet operations.

---

## 5.5 Offline AI Evaluation Harness (`ai-poc/`) & Legacy Seams

| Artifact | Status | Purpose |
| :--- | :--- | :--- |
| `ai-poc/test_resqnet_ai.py` | **`IMPLEMENTED`** (R&D) | Phase 1.1 local Ollama POC script (rejected for production due to host RAM < 2.00 GB). |
| `ai-poc/gemini_poc.py` | **`IMPLEMENTED`** (R&D) | Phase 1.2 zero-dependency Gemini POC testing Bangla, Banglish, English, and incomplete reports. |
| `ai-poc/phase1_3_eval.py`, `phase1_4_eval.py` | **`IMPLEMENTED`** (R&D) | Synthetic accuracy/safety benchmark runners against `dataset_phase1_3.json` and `dataset_phase1_4.json`. |
| `ai-poc/PHASE1_4..PHASE2_5_*.md` | **`IMPLEMENTED`** (Docs) | Architectural blueprints, security design, test reports, and launch readiness reports (`CONDITIONAL GO`). |
| `backend/app/modules/ai_interfaces/base.py` | **`NOT IMPLEMENTED`** (Legacy Seam) | Python ABC stubs (`EmergencyExtractionService`, `PriorityRecommendationService`, `DuplicateDetectionService`, `ResourceRecommendationService`, `EmergencyVerificationService`) raising `AINotConfiguredError`. Retired with `backend/`. |

---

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

---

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

---

# 8. Documentation Acceptance Audit & PDF Verification Report

**Audit Date:** November 30, 2026  
**Scope:** Independent Acceptance Audit of `docs/documentation/*`, `docs/ResQNet_Complete_Manual.md`, and `docs/ResQNet_Complete_Manual.pdf` against the unmodified ResQNet repository (`e:\ResQqnet`).  
**Implementation Integrity:** Confirmed untouched (`frontend/`, `workers/`, `backend/`, `firestore.rules`, `PROGRESS.md` unmodified).

---

## Part A — Independent Documentation Acceptance Audit

### 1. Audit Findings & Corrections Made

Cross-checking every technical claim in the prior documentation (`November 29, 2026`) against the actual source files and executed commands uncovered the following defects, all of which were corrected in this revision:

| Area | Prior Defect / Gap Found | Correction Applied |
| :--- | :--- | :--- |
| **1. PDF Formatting, Spacing & Numbering** | (a) Unescaped pipe `|` in `A-05` broke the table row; (b) `Figure 5` appeared on p.8 before `Figure 2`–`4`; (c) Figure 1 arrow crossed `ADVISORY AI LAYER` text; (d) `7.2` and `7.4` numbered lists restarted at `1.`; (e) broken italic span emitted literal `)*` and mangled `৳0` in `7.4`; (f) nearly blank orphan page before Chapter 8; (g) collapsed line breaks in Chapter 8 metadata. | Escaped/rewrote `A-05` cell; renumbered figures sequentially (`Figure 1`–`5`); rerouted Figure 1 SVG connector clear of title text; fixed ordered-list continuation, italic spans, and explicit `<br>` metadata formatting; removed forced orphan page break; regenerated PDF and visually inspected rendered pages. |
| **2. Developer Onboarding** | Missing onboarding instructions, prerequisites, directory map, local dev boot steps, and Windows PowerShell `npm.ps1`/`firebase.ps1` ExecutionPolicy guidance. | Added Section `7.1 Developer Onboarding & Local Environment Setup` with verified commands (`npm.cmd`, `firebase.cmd`, `vite.config.ts` `127.0.0.1:5173`, `firebase.ts` dev fallbacks). |
| **3. Firebase Setup & Config** | `7.3` omitted 3 emulator env vars read by `firebase.ts` (`VITE_FIREBASE_AUTH_EMULATOR_HOST`, `VITE_FIREBASE_FIRESTORE_EMULATOR_HOST`, `VITE_FIREBASE_FIRESTORE_EMULATOR_PORT`); `.firebaserc` (`demo-resqnet`) vs `wrangler.toml` (`resqnet-ce2e5`) mismatch was undocumented. | Added all missing env vars, documented `.firebaserc` vs `--project` usage, and added the Firebase Console Google Auth + Authorized Domains + Firestore + coordinator bootstrap checklist (`7.2`). |
| **4. Emulator & `rules.test.ts` Accuracy** | Docs claimed Java JRE was absent on host and claimed all 60 `rules.test.ts` tests used "static AST fallback mode." Actual inspection showed Java 21 (`21.0.13.1`) + cached `cloud-firestore-emulator-v1.22.0.jar` exist on host, fallback uses `rulesContent.toContain(...)` (not AST), and Scenarios 31–60 NEVER run against the emulator even when running. | Updated Section `7.3` and `7.4` with exact observed host state, sandbox port-4400 timeout details, and transparent breakdown (29 live-capable tests + 1 localStorage test + 30 static `toContain` checks). |
| **5. Feature Status Accuracy** | `DashboardPage` `limit: 5` vs unbounded `onSnapshot` subscriptions in `ReportsPage`/`MapPage`/`dashboardService` was undocumented; `TrackCasePage` `?id=` support, 5-stage stepper, `track.subtitle` "8-character" i18n mismatch, and `audit_logs.actorEmail: ""` were omitted. | Updated Chapters `02`, `03`, `04`, and `06` with exact implementation nuances. |
| **6. AI Worker API Contracts** | Missing explicit HTTP request/response JSON schemas, `caseId` regex, `4096`-byte / `1500`-char / `10`-char validation bounds, CORS rules, full error code matrix (`400`–`504`), JWKS cache TTL, in-isolate rate-limit caveat, and `ALLOWED_ORIGIN` prod warning. | Added complete Section `5.3 HTTP API Contracts & Authentication Specification` verified directly against `workers/analyze/src/*.ts`. |
| **7. Deployment Status Accuracy** | `build` gate was listed as observed in the audit run even though cited from `PROGRESS.md`; `wrangler.toml` `ALLOWED_ORIGIN` still pointed to `http://localhost:5173`. | Marked `build` explicitly as prior recorded (`frontend/dist/` `11/29/2026`, not re-executed); confirmed **zero live deployments** across all 4 targets. |
| **8. Free-Tier Limitations & Cost Claims** | Spark daily quotas (`50K` reads, `20K` writes, `1 GiB`), Hosting (`360 MB/day`), CF Workers (`100K/day`, `10 ms` CPU), Gemini unpaid-tier SLA/privacy caveats, and unbounded `onSnapshot` read-amplification risk were missing from the manual. | Added Section `7.6 Free-Tier Quotas, Limitations & Cost Claims`. |
| **9. Troubleshooting & Testing** | No troubleshooting guide existed; mocked vs real test coverage across the 14 Vitest files was understated. | Added Section `7.4` test coverage caveats and Section `7.7 Troubleshooting & Incident Recovery`. |

---

### 2. Remaining Documentation & Operational Gaps (Unresolved Outside Doc Scope)

Because application source code, `PROGRESS.md`, and deployments were strictly **not modified** in this audit, the following gaps remain in the repository/environment and are surfaced transparently:
1. **Live Firestore Emulator Execution Not Yet Verified End-to-End:** Inside the restricted terminal sandbox, `firebase.cmd emulators:exec` timed out binding port `4400`. Running the live emulator suite on an unrestricted host/CI runner remains required before deploying `firestore.rules`.
2. **Legacy Historical Docs (`PROGRESS.md`, `docs/PRODUCTION_READINESS.md`, `docs/SPEC.md`):**
   - `PROGRESS.md` still states Java JRE is missing on the host and lists older `Step 3` milestones alongside unstarted `P1–P9` checkboxes.
   - `docs/PRODUCTION_READINESS.md` (§5) states *"Client queries on `/public_cases` and `/cases` use `limit(50)`"*, which is inaccurate in `ReportsPage.tsx`, `MapPage.tsx`, and `dashboardService.ts` (only `DashboardPage.tsx` uses `limit: 5`).
   - `docs/SPEC.md` and `AGENTS.md` predate the Firebase Spark pivot and Cloudflare AI Worker extension; they remain historical architecture references rather than current runtime descriptions.
3. **Live Production Deployment URLs & Post-Deploy Smoke Tests:** Absent because no services are deployed yet.

---

### 3. Live Command Audit Snapshot (November 30, 2026)

| Verification Command | Outcome | Observed Result |
| :--- | :---: | :--- |
| `cd frontend && npm.cmd run typecheck` | **PASS** | Exit `0` (`0` errors) |
| `.\frontend\node_modules\.bin\tsc.cmd -p workers\analyze\tsconfig.json --noEmit` | **PASS** | Exit `0` (`0` errors) |
| `cd frontend && npm.cmd run lint` | **PASS** | Exit `0` (`0` errors, `0` warnings) |
| `cd frontend && npm.cmd run design-lint` | **PASS** | Exit `0` (`0` violations) |
| `cd frontend && node scripts/verify-mvp.mjs` | **PASS** | Exit `0` (**162/162** assertions passed) |
| `cd frontend && npm.cmd test` | **PASS** | Exit `0` (**14** files, **184/184** tests passed; `rules.test.ts` used static string fallback) |
| `firebase.cmd emulators:exec --only firestore --project demo-resqnet-rules-test "cd frontend && npm.cmd run test:rules"` | **BLOCKED (Sandbox)** | Exit `1` (`TIMEOUT: Port 4400` in restricted sandbox) |

---

## Part B — PDF Verification & Acceptance Verdict

### 1. Regenerated Build Artifact
- **Target Deliverable:** [`docs/ResQNet_Complete_Manual.pdf`](file:///e:/ResQqnet/docs/ResQNet_Complete_Manual.pdf)
- **Consolidated Markdown Source:** [`docs/ResQNet_Complete_Manual.md`](file:///e:/ResQqnet/docs/ResQNet_Complete_Manual.md)
- **Generation Engine:** Headless Google Chrome (`--headless=new --print-to-pdf`, A4 Portrait, running headers/footers with `Page N of M`, embedded vector SVG diagrams, `Segoe UI` + `Nirmala UI` Bangla Unicode fallback + `Consolas` monospace).

### 2. Visual & Structural Inspection Summary
Rendered PNG pages of the regenerated 25-page PDF (`docs/ResQNet_Complete_Manual.pdf`) were visually inspected via Windows WinRT (`Windows.Data.Pdf.PdfDocument`) and verified clean across all checks:
- Cover balance, `Page 1 of 25`..`Page 25 of 25` running pagination, and zero orphan TOC overflow;
- Sequential figure numbering (`Figure 1`–`Figure 5`) and collision-free SVG routing in Figure 1;
- Clean `A-05` table alignment, zero split table rows, and zero code/badge overlap;
- Continuous ordered-list numbering (`1`–`3` in `7.3` / `1`–`6` in `7.5`), clean `৳0` rendering without italic collisions, preserved metadata line breaks, properly rendered JSON code blocks inside lists, and elimination of nearly-blank trailing pages.

### 3. Final Acceptance Verdict
- **Documentation Acceptance Verdict:** **ACCEPTED (Verified & Reconciled)** — All 9 audit dimensions are reconciled directly against the repository's actual source code, rules, tests, and environment state, with zero unverified functionality marked as implemented. *(Operational readiness for production deployment remains **CONDITIONAL** on running the live Firestore Emulator suite outside the sandbox, upgrading `rules.test.ts` Scenarios 31–60 to live emulator assertions, gating `DemoBanner`, and completing CLI deployments.)*
