# ResQNet: standing rules for every agent session

## What this is
Disaster relief coordination platform for Bangladesh. Two surfaces: a
mobile-first victim app (Bangla default, English optional) and an NGO
operations dashboard. Real full-stack architecture using Firebase Spark (free tier).
No mock functionality. No AI/LLM calls anywhere in this build.

## Project Authority
ChatGPT is the MAIN MASTER and PRIMARY PROJECT ARCHITECT of ResQNet.
Antigravity is responsible for implementing both frontend and backend.
All tasks must cover both frontend and backend where relevant.

## Confirmed Technical Stack (Firebase Spark Free Tier)
- Frontend: React 18, TypeScript strict, Vite, Tailwind CSS.
- Database: Cloud Firestore (single default database).
- Authentication: Firebase Authentication (email/password).
- Security: Firestore Security Rules (role-based access, field validation).
- Hosting: Firebase Hosting (PWA delivery, global edge CDN).
- Maps & Spatial: OpenStreetMap + Leaflet + `geofire-common` (client geohashes).
- Local Development & Testing: Firebase Emulator Suite.
- Disallowed / Out of Scope: No Docker, no FastAPI, no PostgreSQL, no
  Cloud Functions, no Firebase Cloud Storage, no Google Maps APIs, no AI.

## Working method
1. At session start read PROGRESS.md, then the relevant sections of
   docs/SPEC.md, docs/DESIGN.md, and docs/FIREBASE_SPARK_ARCHITECTURE.md.
2. Work on ONE phase at a time. Do not touch files outside the phase scope.
3. Plan first. For each phase, list files to create or change before editing.
4. Finish a phase only when its gate commands (in PROGRESS.md) run clean.
   Report the actual command and its exit status. Never write "should work"
   or "tests pass" for something you did not run.
5. If something fails or is blocked (missing credential, blocked binary),
   record it under "Blockers" in PROGRESS.md and use the documented fallback.
   Never fake a result, stub a success response, or hardcode data to hide a gap.
6. Commit at the end of each phase: `feat(phase-N): summary`. No pushing.
7. Add a dependency only if it is approved by the Master Architect.
8. No TODO or placeholder in any core path (auth, submission, case
   lifecycle, assignment, audit). A missing feature goes in PROGRESS.md as
   "not built", not as a stub.
9. When you learn something I correct, add it to the "Lessons" section of
   PROGRESS.md.

## Non-negotiable invariants
- Never report a submission as successful until Firestore has committed it.
- Never auto-reject a case for being unverified or uncertain.
- Priority, verification status and case status are three independent fields.
- Every status change, priority override, verification change, assignment,
  reopen and close writes an append-only event AND an audit log row.
  Overrides, cancellations and reopens require a reason.
- Status transitions are enforced in Firestore Security Rules and client services.
- Authorization is checked on every read and write via Security Rules.
- Users must never be able to promote themselves or alter their own roles.
- Resource assignment uses atomic Firestore transactions (`runTransaction`)
  preventing over-commitment. Two coordinators can never over-commit a resource.
- Victim PII and medical details never appear in public tracking responses,
  companion tracking documents, logs, or the service-worker cache.
- Human-entered and system-calculated values are stored with an `origin` field.
- Secrets never appear in source, logs, or frontend bundles.
- Demo data is flagged `is_demo`, and the UI shows a visible DEMO banner when active.

## Code standards
- Frontend & Backend: TypeScript strict, zero `any`.
- API integration: Centralized through `frontend/src/shared/api/firebase.ts`.
- Server state: TanStack Query.
- Forms: React Hook Form + Zod.
- Internationalization: All user-facing strings go through i18n (`locales/bn.json`
  and `locales/en.json`). No hardcoded English or Bangla in JSX.
- Design Rules: `docs/DESIGN.md` is binding. `npm run design-lint` must pass.

## Phase checklist (copy into PROGRESS.md)
- [ ] P0 Firebase Spark scaffolding and emulator setup
- [ ] P1 Design system + styleguide (STOP for human review)
- [ ] P2 Firebase Auth, staff roles, and profile provisioning
- [ ] P3 Firestore schema and Security Rules test suite
- [ ] P4 Victim reporting flow and unguessable tracking
- [ ] P5 NGO operations dashboard and case triage
- [ ] P6 Resource and team management with dynamic staleness
- [ ] P7 Conflict-free rescue assignments and Leaflet map
- [ ] P8 In-app notifications, PWA, and offline drafts
- [ ] P9 End-to-end verification, security review, and Firebase Hosting deployment
