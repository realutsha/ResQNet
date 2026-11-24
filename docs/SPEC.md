# ResQNet Specification

## 1. Scope
ResQNet helps NGOs manage emergency requests from report to outcome:
victim report -> triage -> verification -> resource/team assignment ->
delivery -> closure. Disasters: flood, cyclone, storm, landslide, fire,
building emergency, medical emergency, other.

Must be fully usable without AI. AI is a future phase; only the seams in §15
are built.

Delivery tiers:
- MVP slice (P0-P6): victim submits, victim tracks, coordinator triages and
  verifies, resource manager registers a boat, coordinator assigns it,
  rescue team reports progress, coordinator closes the case. Everything in
  that path is real, tested, and audited.
- Full (P7-P8): dashboard analytics, operations map, reports and CSV,
  PWA hardening, deployment.

The app is not a replacement for the national emergency number 999. The
victim home page and every confirmation screen say so plainly.

## 2. Fixed technical decisions
Frontend: React, TypeScript, Vite, Tailwind CSS, React Router, Axios,
Lucide React, React Hook Form, Zod, react-i18next, TanStack Query,
Recharts, vite-plugin-pwa, Vitest, Testing Library, Playwright.
Backend: Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 (sync), psycopg 3,
GeoAlchemy2, Alembic, argon2-cffi, slowapi (rate limiting), Pytest.
Database: PostgreSQL 16 + PostGIS 3. UUID primary keys, timestamptz everywhere.
Maps: provider adapter `MapProvider` with two implementations.
- Default: MapLibre GL JS or Leaflet with OpenStreetMap-compatible tiles
  (no API key, no billing). Tile URL is configurable. Note: the public OSM
  tile server forbids heavy production use, so production needs a tile
  provider with a free tier or self-hosting.
- Optional: Google Maps JS API when `VITE_GOOGLE_MAPS_API_KEY` is set.
- If no tiles are reachable, fall back to address/landmark/coordinate input
  with a clear "map unavailable" message. Never render a fake map.
Auth: server-side sessions stored in PostgreSQL, httpOnly + Secure +
SameSite=Lax cookie, CSRF header on mutating requests, Argon2id passwords,
login throttling. (No JWT in browsers.)
Realtime: polling (30 s) on dashboard and notifications. No websockets in v1.
Infra: Docker (DB only for local dev; full compose for prod-like runs),
GitHub Actions CI, `.env.example`.
Architecture: modular monolith. Backend modules: auth, cases, resources,
teams, assignments, notifications, analytics, audit, geo, ai_interfaces.

## 3. Domain model (Alembic migrations required)
Core tables: organizations, users, roles, permissions, role_permissions,
user_roles, sessions, cases, case_locations, case_people, case_events,
case_notes, case_flags, resources, resource_updates, teams, team_members,
assignments, assignment_events, notifications, audit_logs, app_settings,
idempotency_keys (or unique `client_submission_id` on cases),
ai_assessments (empty, see §15).

Key rules:
- `cases.reference`: public human-readable code like `RQ-7K3M9X` (unambiguous
  alphabet, no 0/O/1/I). Internal id is a UUID and never exposed to victims.
- `cases.client_submission_id` is UNIQUE. A retried submission returns the
  existing case, not a new one.
- `cases.tracking_pin_hash`: 6-digit PIN generated server-side, shown once on
  the confirmation screen, stored hashed (HMAC with server pepper).
- `cases.original_message` is immutable.
- `cases.priority` enum: UNASSESSED (default), LOW, MEDIUM, HIGH, CRITICAL.
  Every change stores `origin` (HUMAN | SYSTEM), actor, reason.
- `cases.verification` enum: UNVERIFIED (default), PARTIALLY_VERIFIED,
  VERIFIED, FLAGGED.
- `cases.status`: see §6.
- `case_locations`: `geog geography(Point,4326)` nullable (a case with no
  coordinates is valid), `source` (GPS | MAP_PIN | ADDRESS_ONLY),
  `accuracy_m`, `captured_at`, division/district/upazila/union codes,
  address text, landmark. GiST index on `geog`.
- `resources`: category, `quantity_total`, `quantity_committed` with
  CHECK (0 <= committed <= total), `status` (CONFIRMED | RECHECK |
  UNAVAILABLE | ASSIGNED), `last_confirmed_at`, `last_confirmed_by`,
  `geog`, operating area, responsible person or organization (NOT NULL
  for one of them), `is_demo`. `resource_updates` is append-only.
- `assignments`: case_id, resource_id nullable, team_id nullable
  (at least one), quantity, instructions, status
  (PROPOSED -> ACTIVE -> COMPLETED | CANCELLED), timestamps. History kept
  in `assignment_events`.
- Staleness thresholds live in `app_settings` per resource category
  (defaults: boats/vehicles/ambulances/teams 6 h, supplies 24 h,
  shelters 12 h). A stale resource renders a warning and is excluded from
  "suggested" matches.
- `audit_logs` and all `*_events`/`*_updates` tables are append-only.
  The application DB role has INSERT and SELECT only on them.

## 4. Victim app (public, no account)
Default language Bangla, English toggle, preference persisted. Use Bangla
digits when the locale is `bn`.

Routes: `/`, `/victim`, `/victim/report`, `/victim/report/confirmation`,
`/victim/track`, `/victim/help`.

Home: ResQNet mark, language switch, one dominant "Report an emergency"
action, "Track my request" secondary, 999 notice, 4 short safety tips.
Nothing else.

Report flow (one decision per screen, step indicator, autosaving draft):
1. What happened? Disaster type (large tap targets), plus optional free-text
   description in the victim's own words. The text is stored verbatim as
   `original_message`. It is not sent anywhere or analyzed.
2. People affected: total (required, with "I don't know" option), children,
   elderly, people with disabilities (all optional, steppers with "unknown").
3. What help is needed: multi-select (rescue/boat, medical, food, water,
   shelter, medicine, other). Selecting medical reveals a medical details
   field.
4. Where are you: see below.
5. Contact: name, phone (Bangladesh format validation `+8801[3-9]XXXXXXXX`
   or `01[3-9]XXXXXXXX`, `inputmode="tel"`), optional alternate contact.
6. Review and send.
Incomplete submissions are accepted. Only disaster type OR description,
plus some way to reach the person (phone or alternate contact) or a
location, are required. State exactly what is missing if validation fails.

Location:
- Option A, "Use my current location": explain why before the browser
  permission prompt. Capture lat/lng, accuracy, timestamp, source=GPS.
  Let the user move the pin afterward (then source=MAP_PIN).
- Option B, "Choose on map / enter address": map pin, search where the
  provider supports it, plus division -> district -> upazila -> union
  dropdowns (seeded from a vetted Bangladesh administrative dataset;
  document the source), address text, landmark.
- GPS is never mandatory and never tracked continuously. Only one fixed
  point per report is stored.

Submission: generate `client_submission_id` on the client when the draft is
created. Show success only after a 201/200 from the server. Confirmation
screen shows reference, PIN (with "write this down / screenshot" prompt),
timestamp, status, and how to track.

Tracking: reference + PIN. Rate-limit and lock out after 5 failures per
reference per 15 min. Response contains only: reference, submitted_at,
public status label, last_updated_at, and a public-safe timeline (no staff
notes, no contact data, no assignment details). Same error message for
"wrong PIN" and "unknown reference".

## 5. Operations app (staff login required)
Routes under `/ops/*`: dashboard, cases, cases/:id, map, resources,
resources/new, resources/:id, teams, teams/:id, assignments, notifications,
reports, users, audit, settings.

Cases list: server-side pagination, search (reference, name, phone where the
role allows), filters (disaster type, priority, status, verification, date
range, district), sorting (submitted time, priority). Filters sync to the
URL. A default "Needs attention" view: CRITICAL or unverified-and-new or
stale-assigned, newest first.

Case detail: original message, structured data, contact info (role-gated),
location with source and accuracy badge and map, three separate indicators
(priority, verification, status), assigned teams/resources, full timeline
(events + notes), and role-gated actions: change status, set priority,
set verification, add internal note, add public-safe update, assign, escalate,
reopen, close with outcome.

Dashboard: every number from SQL. Counts (total, new, under review,
critical, assigned, in progress, completed, available resources, resources
needing recheck), trend over time, status breakdown, disaster type
distribution, recent cases, recent activity. Proper empty states.

## 6. Case lifecycle (backend state machine)
States: SUBMITTED, UNDER_REVIEW, REVIEW_REQUIRED, VERIFIED, ASSIGNED,
IN_PROGRESS, ASSISTANCE_DELIVERED, CLOSED, REOPENED, CANCELLED.

Allowed transitions:
- SUBMITTED -> UNDER_REVIEW, REVIEW_REQUIRED, CANCELLED
- UNDER_REVIEW -> VERIFIED, REVIEW_REQUIRED, CANCELLED
- REVIEW_REQUIRED -> UNDER_REVIEW, VERIFIED, CANCELLED
- VERIFIED -> ASSIGNED, REVIEW_REQUIRED, CANCELLED
- ASSIGNED -> IN_PROGRESS, VERIFIED (assignment cancelled), CANCELLED
- IN_PROGRESS -> ASSISTANCE_DELIVERED, ASSIGNED, REVIEW_REQUIRED
- ASSISTANCE_DELIVERED -> CLOSED, IN_PROGRESS
- CLOSED -> REOPENED (reason required)
- CANCELLED -> REOPENED (reason required)
- REOPENED -> UNDER_REVIEW

Emergency override (documented assumption): a COORDINATOR may assign a
CRITICAL case from SUBMITTED or UNDER_REVIEW without verification by giving
a reason. The case keeps verification=UNVERIFIED and is flagged.

Reopen, cancel, close and override require a reason. Each transition
writes a `case_events` row and an `audit_logs` row and may create
notifications.

## 7. Resources, teams, assignments
Resource categories: rescue boat, vehicle, ambulance, rescue team,
volunteer group, food, drinking water, medicine, medical equipment,
rescue equipment, shelter, other.

Resource manager actions: register, edit, confirm availability, mark
RECHECK, mark UNAVAILABLE, update location and quantity, add verification
note, view full history. New resources start as RECHECK until confirmed.

Teams: name, organization, leader, contact, members, skills, capabilities,
operating area, base location (a fixed point, not live tracking),
availability, last confirmed time, active flag. Admin or resource manager
manages them. No team data in any public endpoint.

Matching (deterministic, explainable, not AI): for a case, rank candidates
by (1) category/capability fit with requested assistance, (2) available
quantity, (3) distance via `ST_DWithin`/`ST_Distance` on geography, (4)
freshness of `last_confirmed_at`, (5) not already committed elsewhere,
(6) team availability. Each suggestion returns `reasons[]` such as
"Rescue boat, 3.2 km away, confirmed 40 min ago, 1 of 1 available".
Stale or UNAVAILABLE resources are shown separately and are not suggested.
Nothing is dispatched automatically; a coordinator confirms.

Assignment concurrency: inside one transaction, `SELECT ... FOR UPDATE` the
resource row, verify availability and capacity, increment
`quantity_committed`, insert the assignment and events, commit. A losing
concurrent request gets 409 with a clear message. Completing or cancelling
an assignment releases quantity and keeps history.

Rescue team role can see only cases assigned to its team and can update
progress and report delivery.

## 8. Operations map
Layers: cases, resources, teams (base points). Marker shapes differ per
layer (see DESIGN). Click opens a compact side panel. Filters: priority,
disaster type, status, resource category, availability. Each case marker
shows its location basis (GPS / map pin / address-only) and the panel
states that a pin is not proof of verification. Cases without coordinates
are listed in a side list, not dropped. Cluster markers when dense.

## 9. Notifications
In-app only: table, API, read/unread, history, dashboard panel. Events: new
case, critical case, assigned, status change, resource changed or needs
recheck, team assignment change, reopened, closed. A `NotificationChannel`
interface exists with only `InAppChannel` implemented. Do not claim SMS or
WhatsApp exists.

## 10. Roles and permissions
Staff roles: VOLUNTEER, RESCUE_TEAM, COORDINATOR, RESOURCE_MANAGER, ADMIN.
Victims have no accounts (tracking uses reference + PIN).

| Capability | VOLUNTEER | RESCUE_TEAM | COORDINATOR | RESOURCE_MANAGER | ADMIN |
|---|---|---|---|---|---|
| View assigned cases | yes | yes | all | limited (no contact PII) | all |
| Update task/response progress | yes | yes | yes | no | yes |
| Triage, priority, verification | no | no | yes | no | yes |
| Assign / close / reopen | no | no | yes | no | yes |
| Register and verify resources | no | no | view | yes | yes |
| Manage teams | no | no | view | yes | yes |
| Users, roles, settings, audit | no | no | no | no | yes |
| Reports and CSV export | no | no | yes | resource reports | yes |

Only ADMIN can grant roles; nobody can grant a role above their own. No
public admin registration. First admin is created with
`python -m app.cli create-admin` (interactive password prompt, never via
env var). Sensitive reads (full contact info) are audit-logged.

## 11. Audit
Actor, action, entity type/id, before/after, reason, timestamp, IP and
user-agent. Cover: login success/failure, role changes, status, priority,
verification, resource confirmation and availability, assignment lifecycle,
reopen, close, sensitive reads. ADMIN can view and filter; nobody can edit
or delete.

## 12. Reports
Date-filtered, SQL-backed: totals; by type, priority, status; mean time to
acknowledge (SUBMITTED -> UNDER_REVIEW), to assign, to delivery; unresolved;
resource utilization and availability; completed; reopened. CSV export with
formula-injection protection (prefix cells beginning with `= + - @`).
Metrics pages carry a short note that response times alone do not measure
rescue effectiveness.

## 13. Offline and low bandwidth
PWA manifest, service worker caching static assets only (never API
responses containing victim data). Draft persisted locally with minimal
fields; medical details and contact numbers are cleared from local storage
on confirmed submission or after 24 h. States: DRAFT, PENDING_SYNC,
SUBMITTED, FAILED. Retries use the same `client_submission_id` with backoff
and a manual "Retry now". Pages should be usable on slow 3G: route-level
code splitting, no heavy images, self-hosted subset fonts.

## 14. Security
Argon2id, backend RBAC, Pydantic validation, ORM-only queries, CORS limited
to configured origins, security headers, CSRF protection, rate limiting on
login, submission and tracking, no PII or tokens in logs, structured JSON
logs with request IDs, secrets from environment, `/health` and `/ready`
endpoints, backup and restore documented. Uploads are not in scope for v1.

## 15. Future AI seams (interfaces only)
Create `app/ai_interfaces/` with abstract classes: EmergencyExtractionService,
PriorityRecommendationService, DuplicateDetectionService,
ResourceRecommendationService, EmergencyVerificationService, each with a
`NotConfiguredProvider` that raises a clear "AI not enabled" error. Create
the empty `ai_assessments` table (case_id, kind, extracted_fields JSONB,
explanation, confidence, provider, model, processed_at, missing_info,
human_correction, review_status). No call sites in the app flow, no UI.

## 16. Testing
Backend (Pytest, real PostGIS test DB): auth, RBAC matrix, submission
(including idempotent retry and no-GPS and incomplete), tracking lockout,
state machine (every legal and illegal transition), priority/verification
independence, resource lifecycle, matching reasons, concurrent assignment
(two threads, one winner), audit and notification creation, DB-unavailable
returns 503 not 500 with stack trace.
Frontend (Vitest): form validation, i18n switch and persistence, route
guards, draft persistence and sync states.
E2E (Playwright, Chromium, 1 worker): the MVP path in §1, plus GPS-denied,
offline-then-retry, and unauthorized case access.
Manual checklist for things automation cannot do (real GPS on a phone,
slow-network behavior, Bangla rendering on a low-end Android device) goes
in `docs/manual-qa.md`.

## 17. Deployment
Dockerfiles for backend and frontend, `docker-compose.dev.yml` (DB only),
`docker-compose.yml` (full stack), GitHub Actions (lint, type-check, test,
build). Docs: `docs/{architecture,database,api,permissions,security,deployment}.md`
plus README with exact local run commands. Production database must be a
managed Postgres that supports PostGIS; verify the provider's current free
tier and PostGIS support before choosing, and document the choice. No dev
credentials in production, DB not publicly exposed.

## 18. Final report (end of P8)
Features built vs not built, folder structure, schema summary, endpoint
list, roles, pages, test results with real counts, known limitations,
environment variables, run commands, demo admin setup, deployment steps,
and the AI integration points from §15.
