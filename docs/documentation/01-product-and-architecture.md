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
