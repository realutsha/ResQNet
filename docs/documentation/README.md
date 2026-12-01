# ResQNet Complete Technical & Product Documentation

**Project:** ResQNet — Disaster Relief & Resource Coordination Platform for Bangladesh  
**Version / Baseline:** Firebase Spark + Edge Advisory AI Snapshot (November 30, 2026)  
**Target Budget Constraint:** ৳0 Permanent Free-Tier Operation (Firebase Spark + Cloudflare Workers Free + Gemini Free Tier + OpenStreetMap)  
**Primary Languages:** Bangla (`bn`, default) & English (`en`)

> [!IMPORTANT]
> **Documentation Scope & Truthfulness Policy**  
> This documentation system covers the **entire ResQNet product**, spanning **IMPLEMENTED**, **PARTIALLY IMPLEMENTED**, **IN PROGRESS**, **PLANNED**, and **NOT IMPLEMENTED** components. Every feature, API contract, test gate, and deployment target is labeled with its verified status based on direct inspection of the repository and executed commands. Planned or unfinished features are documented via clear design specifications and gap analyses—never presented as completed functionality.

---

## Status Classification Legend

| Status Badge | Definition |
| :--- | :--- |
| **`IMPLEMENTED`** | Fully built in source code, integrated into the active runtime path, and verified via tests or static gates. |
| **`PARTIALLY IMPLEMENTED`** | Core scaffolding or a simplified subset exists in source code, while full specification features, sub-workflows, or constraints remain incomplete. |
| **`IN PROGRESS`** | Code or design artifacts exist and are actively transitioning toward completion or awaiting environmental/operational unblocking (e.g., live emulator verification outside sandbox, CLI auth, UI parity). |
| **`PLANNED`** | Officially specified in `docs/SPEC.md`, `docs/DESIGN.md`, or `docs/FIREBASE_SPARK_ARCHITECTURE.md` for future phases, with no active runtime implementation yet. |
| **`NOT IMPLEMENTED`** | Explicitly out of scope for v1, superseded by architectural pivots, or absent from the codebase without active build work. |

---

## Documentation System Index

| Document | Title | Contents & Coverage |
| :--- | :--- | :--- |
| **[01-product-and-architecture.md](file:///e:/ResQqnet/docs/documentation/01-product-and-architecture.md)** | Product Vision & System Architecture | Product mission, 999 safety invariant, architectural evolution (FastAPI/PostGIS → Firebase Spark → AI-Optional Hybrid), runtime topology, deployment status, and free-tier boundaries. |
| **[02-feature-status-matrix.md](file:///e:/ResQqnet/docs/documentation/02-feature-status-matrix.md)** | Master Feature Inventory & Status Matrix | Complete feature-by-feature table mapping all functional domains to exact status tags, source files, spec references, and remaining gaps. |
| **[03-data-model-and-security.md](file:///e:/ResQqnet/docs/documentation/03-data-model-and-security.md)** | Data Architecture, Firestore Schema & Security | Active Firestore collections (`users`, `cases`, `public_cases`, `public_tracking`, `resources`, `audit_logs`), planned collections, `firestore.rules`, composite indexes, and RBAC matrix. |
| **[04-frontend-ui-and-design-system.md](file:///e:/ResQqnet/docs/documentation/04-frontend-ui-and-design-system.md)** | Frontend Application, UI Flows & Design System | React 18 SPA routes, pages, components, `docs/DESIGN.md` tokens, `design-lint.mjs`, 3 indicator systems, Leaflet map, demo-banner discrepancy, and Bangla/English localization. |
| **[05-ai-advisory-and-edge-proxy.md](file:///e:/ResQqnet/docs/documentation/05-ai-advisory-and-edge-proxy.md)** | AI Advisory Layer, Edge Proxy & Safety Boundaries | Cloudflare Worker (`workers/analyze`) full HTTP API contracts, JWKS RS256 + Firestore auth, ASCII/Bangla PII redaction, error code matrix, rate limiter/circuit breaker, and `ai-poc/`. |
| **[06-unfinished-and-planned-components.md](file:///e:/ResQqnet/docs/documentation/06-unfinished-and-planned-components.md)** | Unfinished, In-Progress & Planned Specifications | Detailed design specifications, current state, dependencies, remaining work, and architectural considerations for every incomplete or planned module (Phases P1–P9 gaps). |
| **[07-testing-verification-and-deployment.md](file:///e:/ResQqnet/docs/documentation/07-testing-verification-and-deployment.md)** | Onboarding, Firebase/Emulator Setup, Testing, Free-Tier Limits & Deployment | Developer onboarding, Windows PowerShell rules, Firebase & Emulator setup, verified gate results (184 Vitest tests, 162 MVP assertions), deployment state, Spark/CF/Gemini free-tier limits, and troubleshooting. |
| **[08-documentation-audit-and-pdf-verification.md](file:///e:/ResQqnet/docs/documentation/08-documentation-audit-and-pdf-verification.md)** | Documentation Acceptance Audit & PDF Verification Report | Independent acceptance audit against source code, corrections applied, remaining gaps, and visual/structural PDF verification. |

---

## Consolidated Deliverables

- **Modular Markdown Suite:** `docs/documentation/README.md` and `01`–`08` chapters.
- **Consolidated Single-File Markdown Manual:** [`docs/ResQNet_Complete_Manual.md`](file:///e:/ResQqnet/docs/ResQNet_Complete_Manual.md).
- **Consolidated Print-Ready PDF Manual:** [`docs/ResQNet_Complete_Manual.pdf`](file:///e:/ResQqnet/docs/ResQNet_Complete_Manual.pdf).

---

## Quick Snapshot of Current Technical Reality

- **Active Frontend Build (`frontend/`):** React 18.2 + TypeScript 5.2 (strict) + Vite 5.1 + Tailwind CSS 3.4 + TanStack Query 5.28 + Leaflet 1.9.4 + i18next 23.10 + Firebase Web SDK 10.12.2.
- **Active Database & Auth:** Cloud Firestore + Firebase Authentication (Google Sign-In) with authoritative 373-line `firestore.rules` and 8 composite indexes in `firestore.indexes.json`.
- **Optional AI Extension (`workers/analyze/`):** Standalone TypeScript Cloudflare Worker targeting Gemini `gemini-3.5-flash-lite` (code-complete and unit-tested, **not yet deployed**).
- **Deployment Status:** **No production surface is currently deployed** (Firebase Hosting, Vercel, Firestore Rules/Indexes, and Cloudflare Worker all remain pre-deployment).
- **Legacy / Retired Scaffolding (`backend/`, `docker/`, `docker-compose.dev.yml`):** Initial FastAPI + SQLAlchemy + PostGIS scaffold preserved in repository; domain routers are empty stubs and superseded by Firebase Spark.
- **Automated Gate Status (Verified November 30, 2026):**
  - `npm.cmd run typecheck` (frontend) & `tsc.cmd -p workers\analyze\tsconfig.json --noEmit`: **PASS** (0 errors)
  - `npm.cmd run lint`: **PASS** (0 errors, 0 warnings)
  - `npm.cmd run design-lint`: **PASS** (0 violations)
  - `npm.cmd test` (`vitest run`): **PASS** (14 test files, 184/184 tests; `rules.test.ts` executed in static string-check fallback mode inside the sandbox)
  - `node scripts/verify-mvp.mjs`: **PASS** (162/162 assertions)
  - `npm.cmd run build`: Prior verified bundle in `frontend/dist/` (`11/29/2026`, `PROGRESS.md` reports exit `0`); not re-executed during this documentation-only audit.
