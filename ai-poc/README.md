# ResQNet AI — Architecture, Setup, Security & Recovery Guide

## 1. Final Architecture
ResQNet uses an **AI-Optional, Coordinator-Triggered Hybrid Architecture** at **৳0**:
- **Core Platform (Firebase Spark):** Citizen reporting (`/report`), tracking (`/track`), map (`/map`), resources (`/resources`), and coordinator triage (`/coordinator`, `/reports`) run deterministically with **zero AI dependency**.
- **Advisory AI Proxy (`workers/analyze/`):** Standalone Cloudflare Worker (`POST /api/analyze`, `GET /health`) verifying Firebase ID tokens (`RS256` JWKS) and Firestore `/users/{uid}.role === "coordinator"`, redacting ASCII & Bangla-digit PII, calling `gemini-3.5-flash-lite`, and returning strict schema-validated advisory JSON.
- **Coordinator UI (`frontend/`):** `<AiAdvisoryPanel />` integrated in `ReportsPage.tsx` and `CoordinatorDashboardPage.tsx` strictly inside `isCoordinator` guards.

## 2. Environment Variables (Never Commit Real Secrets)
- **Cloudflare Worker (`workers/analyze/wrangler.toml` + Secrets):**
  - `FIREBASE_PROJECT_ID` (var: `resqnet-ce2e5`)
  - `GEMINI_MODEL` (var: `gemini-3.5-flash-lite`)
  - `ALLOWED_ORIGIN` (var: frontend origin)
  - `GEMINI_API_KEY` (**Cloudflare Worker Secret only** via `wrangler secret put GEMINI_API_KEY`)
- **Frontend (`frontend/.env`):**
  - `VITE_AI_PROXY_URL` (optional; if unset, AI shows unavailable while core ResQNet works normally).
  - **Never** set `VITE_GEMINI_API_KEY`.

## 3. Testing Commands
```powershell
frontend\node_modules\.bin\tsc.cmd -p workers\analyze\tsconfig.json --noEmit
cd frontend
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run design-lint
npm.cmd test
npm.cmd run test:rules
node scripts/verify-mvp.mjs
npm.cmd run build
```

## 4. Security Requirements & Operational Limitations
- Never send `contact.name`, `contact.phone`, `medical_details`, or `address_text` to unpaid Gemini.
- Google's unpaid Gemini terms allow product-improvement/human-review use of prompts; AI must remain coordinator-only and advisory-only.
- Cloudflare Workers Free Plan caps CPU at `10 ms/invocation` and `100,000 req/day`.

## 5. Deployment Checklist (When Authorized)
1. Run live Firestore Emulator rules suite on a JRE-enabled host: `firebase emulators:exec --only firestore "cd frontend && npm.cmd run test:rules"`.
2. Deploy Worker: `cd workers/analyze && wrangler deploy` and `wrangler secret put GEMINI_API_KEY`.
3. Set `VITE_AI_PROXY_URL` in frontend hosting environment variables.
4. Deploy Firestore rules/indexes (`firebase deploy --only firestore:rules,firestore.indexes --project resqnet-ce2e5`) and frontend.

## 6. Recovery Procedures
- **Gemini Quota Exhaustion / Deprecation (`429` / `404` / `503`):** Circuit breaker automatically sheds load for 60s; UI displays `"AI analysis temporarily unavailable. Continue with manual assessment."` while all core workflows continue uninterrupted.
- **Instant AI Kill-Switch:** Remove `VITE_AI_PROXY_URL` or delete `GEMINI_API_KEY` secret in Cloudflare (`wrangler secret delete GEMINI_API_KEY`); ResQNet immediately reverts to 100% deterministic operation with zero downtime.
