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
