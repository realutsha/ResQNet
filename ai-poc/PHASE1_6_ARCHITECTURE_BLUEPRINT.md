# ResQNet AI — Phase 1.6: Production Architecture Blueprint (Permanent ৳0 Constraint)

**Date:** November 29, 2026  
**Author:** Antigravity (Senior Architecture Blueprint — Design Only)  
**Budget Constraint:** **৳0 PERMANENT** (Development, Testing, Hosting, Production, Long-Term Operation)  
**Status:** Architecture Proposal — Pending Phase 1.7 Approval (Zero Production Files Modified)

---

## 1. Executive Summary

ResQNet is a Bangladesh disaster-relief coordination platform whose primary mission is **life-safety emergency intake and coordination reliability**, not AI automation. Under a permanent **৳0** constraint, this blueprint defines an **AI-Optional, Coordinator-Triggered Hybrid Architecture**:

- **Core Platform (100% Deterministic, Always-On):** Victim emergency reporting (`/report`), unguessable tracking (`/track`), OpenStreetMap/Leaflet visualization (`/map`), resource inventory (`/resources`), and coordinator triage (`/coordinator`, `/reports`) continue running entirely on **Firebase Spark (Auth + Firestore + Hosting)** with zero AI dependency.
- **Advisory AI Layer (Optional, Non-Blocking, Coordinator-Only):** A standalone serverless proxy (`POST /api/analyze`) hosted on **Cloudflare Workers Free Plan (৳0)**—which permits public-service/organizational use without non-commercial restrictions—mediates between authenticated coordinators and Google's free-tier **`gemini-3.5-flash-lite`** API.
- **Strict Privacy & Safety:** `GEMINI_API_KEY` never enters the frontend (`VITE_*`). Victim PII (`contact.name`, `contact.phone`, `medical_details`, `address_text`) is never transmitted to the unpaid Gemini tier. AI outputs are strictly **advisory** and never alter Firestore `priority`, `status`, coordinates, or resource assignments automatically.

---

## 2. Existing Architecture Assessment

| Layer | Verified Current Stack | Verified Status |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript strict, Vite, Tailwind CSS | Complete; `typecheck`, `lint`, `design-lint`, `build` pass |
| **Auth & Roles** | Firebase Auth (Google Sign-In) + `/users/{uid}` (`role: "citizen" \| "coordinator"`) | Fail-closed role verification; client role mutation blocked |
| **Database & Rules** | Cloud Firestore (Spark) + `firestore.rules` + `firestore.indexes.json` | 60/60 rules assertions pass; atomic dual-write (`/cases`, `/public_cases`, `/public_tracking`, `events`, `audit_logs`) |
| **Maps & i18n** | OpenStreetMap + Leaflet + `en.json` / `bn.json` | Bilingual with Bangla digit formatting |
| **Hosting Config** | `firebase.json` (Firebase Hosting) & `frontend/vercel.json` (Vercel SPA) | Configured; Vercel Hobby has non-commercial Terms restriction |

**Key Architectural Strength:** ResQNet's deterministic workflow is already production-complete without AI. Any AI failure or quota exhaustion can be isolated with zero impact on core emergency operations.

---

## 3. Architecture Decision Record (ADR)

- **Decision:** Adopt an **AI-Optional, Coordinator-Triggered Hybrid Architecture** using **Firebase Spark** (core platform) + **Cloudflare Workers Free Plan** (standalone `/api/analyze` proxy) + **Google Gemini API Free Tier (`gemini-3.5-flash-lite`)** (advisory inference).
- **Alternatives Rejected:**
  1. **Local AI (Ollama):** Rejected for current hardware in Phase 1.1 (`1.07–1.59 GB` free RAM failed the `2.00 GB` memory-safety gate).
  2. **Frontend-Direct Gemini Calls:** Rejected—exposes `GEMINI_API_KEY` in browser bundles (`VITE_*`) and enables unbounded quota theft.
  3. **Vercel Hobby Serverless Proxy:** Rejected as primary production proxy due to Vercel Hobby's strict **non-commercial / personal-use** Terms of Service restriction.
  4. **Always-On Citizen-Intake AI:** Rejected—exhausts free-tier RPD/RPM during disaster surges and risks sending raw unredacted PII to Google's unpaid tier.
- **Fallback Decision:** If Cloudflare Workers or Gemini Free Tier becomes unavailable or policy-blocked, ResQNet operates cleanly in **AI-Disabled Mode** (frontend-only Firebase Spark) with zero architectural rework.

---

## 4. System Architecture Diagram

```mermaid
flowchart LR
    subgraph Client["React 18 + Vite SPA (Firebase Hosting / Static CDN)"]
        Citizen["Citizen / Victim (/report, /track, /map)"]
        CoordUI["Coordinator Console (/reports, /coordinator)"]
    end

    subgraph Firebase["Firebase Spark Plan (৳0)"]
        Auth["Firebase Authentication"]
        FS["Cloud Firestore + Security Rules"]
    end

    subgraph Proxy["Cloudflare Workers Free Plan (৳0)"]
        API["POST /api/analyze\n1. Verify Firebase JWT\n2. Verify Coordinator Role\n3. Validate & Strip PII\n4. Rate Limit + Schema Validate"]
    end

    subgraph Gemini["Google AI Studio Free Tier (৳0)"]
        Model["gemini-3.5-flash-lite\n(Advisory JSON Only)"]
    end

    Citizen -->|"Submit / Track (No AI)"| FS
    CoordUI -->|"Read / Triage / Audit"| FS
    CoordUI -->|"Optional Click: Analyze\n(Bearer ID Token + Anonymized Text)"| API
    API -->|"Verify Token & Role"| Auth
    API -->|"GET /users/{uid} via User Token"| FS
    API -->|"Server-Side GEMINI_API_KEY"| Model
    Model -->|"Raw JSON"| API
    API -->|"Validated Advisory JSON"| CoordUI
```

---

## 5. Emergency Reporting Workflow (Unchanged, AI-Independent)

1. Citizen (unauthenticated or signed in) opens `/report` and submits emergency details.
2. Client validates Bangladesh phone (`^01[3-9]\d{8}$`), coordinates (`lat: 20–27`, `lng: 88–93`), and required fields.
3. `caseService.createCase` commits an atomic `writeBatch` to `/cases/{caseId}`, `/public_cases/{caseId}`, `/public_tracking/{token}`, and `/cases/{caseId}/events/{eventId}`.
4. Citizen receives their reference code (`RQ-...`) and 24-character tracking token immediately—**never waiting on AI**.

---

## 6. AI Analysis Workflow (Coordinator-Triggered, Advisory-Only)

```mermaid
sequenceDiagram
    actor C as Verified Coordinator
    participant UI as ReportsPage Modal
    participant P as CF Worker /api/analyze
    participant F as Firebase Auth & Firestore
    participant G as Gemini 3.5 Flash-Lite

    C->>UI: Click "Analyze Description (Advisory)"
    UI->>UI: Strip contact, medical_details, address_text
    UI->>P: POST /api/analyze (Authorization: Bearer <ID_TOKEN>, sanitized text)
    P->>F: Verify Firebase ID Token (JWKS RS256)
    P->>F: Read /users/{uid} with caller token -> verify role == "coordinator"
    P->>P: Redact phone/digit/email patterns + length cap
    P->>G: generateContent (responseMimeType: application/json)
    alt Success & Valid Schema
        G-->>P: JSON response
        P->>P: Strict Zod/type validation + advisory wrapping
        P-->>UI: 200 OK (AdvisoryAnalysisResult)
        UI-->>C: Display advisory suggestions (no auto-write)
        C->>F: Coordinator manually confirms & saves priority/status + reason
    else 429 / 503 / Timeout / Invalid JSON
        G-->>P: Error or malformed output
        P-->>UI: 503 / 502 Safe Fallback
        UI-->>C: "AI analysis temporarily unavailable." (Triage continues normally)
    end
```

---

## 7. Hosting & Backend Investigation (Permanent ৳0 Constraint)

| Option | Free-Tier Limits (Verified) | Serverless Execution | CPU / Memory / Duration | Commercial / Public-Service Terms | API Key Protection | Quota Exhaustion Behavior | Production Suitability |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Firebase Spark** | Firestore: 50K reads, 20K writes, 1 GiB; Hosting: 10 GB, 360 MB/day; Auth: free email/Google | **None** (Cloud Functions require Blaze) | N/A | Permitted for prototyping/early apps | **No** (no server runtime) | Rejects requests until daily reset | **Core DB/Auth/Hosting only** (cannot host AI proxy) |
| **B. Vercel Hobby** | 1M invocations/mo, 4 CPU-hrs/mo, 360 GB-hrs, 100 GB transfer | Yes (Node/Edge Functions) | 300s max duration, 250 MB bundle | **Strictly non-commercial / personal use only** (account termination risk) | Yes (Server env vars) | Pauses functions until cycle reset | **Not recommended** for public/NGO production due to Terms |
| **C1. Cloudflare Workers Free** | **100,000 req/day** (account-wide), 50 subrequests/req | **Yes** (V8 Isolates) | **10 ms CPU time/req** (network wait excluded), 128 MB RAM | **Commercial & public-service use permitted** within free limits | **Yes** (`wrangler secret`) | Returns `Error 1027` until 00:00 UTC reset | **Best ৳0 AI proxy** (no card, no spin-down, policy-compliant) |
| **C2. Netlify Free** | 300 monthly credits (shared across bandwidth, builds, functions) | Yes (must host site on Netlify) | Pooled GB-hours | **Commercial use permitted** (no infrastructure reselling) | Yes (Server env vars) | **Pauses entire site** when credits exhaust | Risky: AI traffic could pause the main frontend site |
| **C3. Render Free** | 750 hrs/mo; 512 MB RAM; DBs expire in 30 days | Yes (Web Service) | Spins down after 15m idle (**50–60s cold start**) | Not forbidden, but Render states **not for production** | Yes | Sleeps / throttles | Poor UX (60s cold starts) |
| **D. Frontend-Only (AI Disabled)** | Same as Firebase Spark | None | N/A | Clean | No AI key needed | N/A | **100% reliable fallback** |

*Sources accessed `2026-11-29`: Firebase Pricing (`https://firebase.google.com/pricing`), Vercel Hobby Terms & Limits (`https://vercel.com/docs/limits`, `https://vercel.com/legal/terms`), Cloudflare Workers Limits & Terms (`https://developers.cloudflare.com/workers/platform/limits/`), Netlify Pricing/Terms (`https://www.netlify.com/pricing/`), Render Free Docs (`https://render.com/docs/free`).*

**Hosting Decision:** Keep the core ResQNet frontend/backend on **Firebase Spark** (or Cloudflare Pages for static assets if Hosting bandwidth exceeds 360 MB/day), and deploy `/api/analyze` on **Cloudflare Workers Free Plan**. If Cloudflare Workers is unavailable, disable AI cleanly (Option D).

---

## 8. Backend Proxy Blueprint (`POST /api/analyze`)

1. **Authentication Verification:** Extract `Authorization: Bearer <firebase_id_token>`. Fetch Google's public JWKS (`https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`, cached in memory/Cache API), verify RS256 signature, `iss`, `aud` (`resqnet-ce2e5`), and `exp` using WebCrypto (`< 2 ms` CPU). Reject missing/invalid tokens with `401`.
2. **Coordinator Role Verification:** Using the caller's verified `uid` and bearer token, query Firestore REST API: `GET https://firestore.googleapis.com/v1/projects/resqnet-ce2e5/databases/(default)/documents/users/{uid}`. Verify `fields.role.stringValue === "coordinator"`. Reject non-coordinators with `403`. Never trust client headers or claims alone.
3. **Firestore Report Access Verification:** Coordinator role is authorized per `firestore.rules` (`isCoordinator()`). Client passes only `{ caseId, sanitizedText, languageHint }`; proxy never writes to Firestore.
4. **Input Validation:** Enforce `POST`, `Content-Type: application/json`, `sanitizedText` length `10..1500` chars.
5. **Defense-in-Depth PII Stripping:** Before calling Gemini, apply server-side regex scrubbing for Bangladesh phone patterns (`01[3-9]\d{8}`, `+8801...`), email addresses, NID-like 10–17 digit sequences, and replace matches with `[REDACTED]`.
6. **Prompt Construction:** Wrap `sanitizedText` in an explicit delimiter (`<EMERGENCY_DESCRIPTION>...</EMERGENCY_DESCRIPTION>`) with system instructions treating input as untrusted data (anti-prompt-injection).
7. **Gemini API Communication:** `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent` with `x-goog-api-key: env.GEMINI_API_KEY`, `temperature: 0.1`, `responseMimeType: "application/json"`, and `AbortController` timeout (`10s`).
8. **Structured JSON Validation & Sanitization:** Parse JSON and validate against strict schema (exact keys, types, enums, `people_affected: number | null`). Strip any unexpected keys.
9. **Rate Limiting:** Per-coordinator in-memory/KV-free token bucket or Cloudflare Rate Limiting rule (e.g., max `10` requests/min per coordinator) + global circuit breaker on `429`.
10. **Logging Policy:** Log only `{ requestId, coordinatorUidHash, status, latencyMs, errorCode }`. **Never** log `sanitizedText`, raw prompts, or `GEMINI_API_KEY`.
11. **Secret Management:** `GEMINI_API_KEY` stored exclusively via `wrangler secret put GEMINI_API_KEY` (encrypted at rest, never in `git` or `VITE_*`).

---

## 9. Privacy Architecture

- **Never Sent to Unpaid Gemini:** `contact.name`, `contact.phone`, `contact.alternate_contact`, `peopleAffected.medical_details`, `location.address_text`, `location.landmark`, `lat`/`lng`, `reporterUid`, `trackingToken`.
- **Sent Only:** Redacted `originalMessage` (max 1,500 chars) + optional coarse `disasterType` hint.
- **Honest Limitation:** Removing structured PII fields + regex phone/digit redaction **reduces** exposure but **does not guarantee** 100% anonymization if a reporter embeds a personal name or house number inside free-text Bangla/Banglish. Coordinators must be shown a clear notice that AI analysis uses Google's unpaid Gemini API and should not be triggered on reports containing sensitive personal identifiers in the description.

---

## 10. Security & Threat Model

| Threat | Mitigation |
| :--- | :--- |
| **API Key Theft (`VITE_*` leak)** | Key stored only in Cloudflare Worker secret; never in frontend bundle. |
| **Privilege Escalation (Citizen calling `/api/analyze`)** | Worker verifies Firebase ID token signature + reads `/users/{uid}.role === "coordinator"` via Firestore REST API. |
| **Prompt Injection in Victim Description** | Input wrapped in `<EMERGENCY_DESCRIPTION>` data delimiters; output validated against strict JSON enum/type schema; AI has zero write permissions to Firestore. |
| **Quota Exhaustion / DoS** | Coordinator-only access + per-user rate limiting + 1,500-char cap + non-blocking fallback. |
| **Audit Integrity** | AI never writes `audit_logs`; human coordinator actions continue writing immutable `audit_logs` with `actorId == request.auth.uid`. |

---

## 11. AI Response Contract (Advisory Only)

```json
{
  "advisory": true,
  "model": "gemini-3.5-flash-lite",
  "suggested_category": "fire",
  "taxonomy_match": true,
  "extracted_casualty_count": null,
  "casualty_count_explicit": false,
  "sanitized_summary": "Active fire reported in a residential building with trapped occupants.",
  "missing_information": ["Exact district and upazila", "Verified occupant count"],
  "uncertainty_indicators": ["Exact casualty count not stated in description"],
  "safety_warnings": ["Advisory only. Human coordinator must verify before priority/dispatch."]
}
```
- **Invariant:** Every field is tagged `advisory: true` and mapped to UI preview badges only—never auto-written to `FirestoreCase.priority`, `status`, or `location`.

---

## 12. Failure Handling Matrix

| Failure Condition | Proxy HTTP Status | Frontend Behavior | Core Workflow Impact |
| :--- | :---: | :--- | :--- |
| Gemini `HTTP 429` (Rate Limit / Quota) | `429` | Show `"AI analysis temporarily unavailable."` | **None** — coordinator triages manually |
| Gemini `HTTP 503` / `500` | `503` | Retry once (if safe) or show fallback notice | **None** |
| Request Timeout (`> 10s`) | `504` | Abort & show fallback notice | **None** |
| Invalid JSON / Schema Failure | `502` | Discard malformed output; show fallback notice | **None** |
| Auth / Role Failure (`401` / `403`) | `401` / `403` | Hide/disable AI button; redirect if unauthenticated | **None** |
| Missing/Invalid `GEMINI_API_KEY` | `503` | Feature gracefully disabled | **None** |
| Network Disconnection | Client `fetch` catch | Show offline/unavailable notice | **None** (Firestore offline cache continues) |

---

## 13. Rate Limiting & Surge Strategy (Design Only)

- **10 Concurrent AI Requests:** Handled within ~1.2–2.0s by Cloudflare Workers (`< 5 ms` CPU each). May approach Gemini free-tier RPM (~10–15 RPM) if bursty.
- **50 Concurrent AI Requests:** Exceeds Gemini free-tier RPM; proxy rate limiter queues/sheds excess with `429` fallback (*"AI analysis temporarily unavailable"*). Core Firestore operations unaffected.
- **100 Concurrent AI Requests:** Gemini free-tier `429` circuit breaker trips for 60s; zero cascading failures to Firebase.
- **500 Concurrent Emergency Reports:** Because citizen `/report` does **not** call AI, all 500 reports write directly to Firestore (`500` writes << `20,000`/day Spark limit). ResQNet intake remains **100% operational**.

---

## 14. Cost Analysis (Permanent ৳0 Verification)

| Component | Monthly / Daily Free Allowance | Expected Cost |
| :--- | :--- | :---: |
| **Firebase Auth + Firestore + Hosting (Spark)** | 50K reads/day, 20K writes/day, 1 GiB, 360 MB/day Hosting | **৳0** |
| **Cloudflare Workers Free Plan** | 100,000 req/day, 10 ms CPU/req | **৳0** |
| **Google Gemini API Free Tier (`gemini-3.5-flash-lite`)** | Free-tier RPM/RPD per project (no billing enabled) | **৳0** |
| **OpenStreetMap + Leaflet** | Public tiles + MIT library | **৳0** |
| **Total** | | **৳0** |

---

## 15. Deployment Architecture

- **Frontend:** Firebase Hosting (`firebase.json`) or Cloudflare Pages (if Hosting egress > 360 MB/day), serving `frontend/dist`.
- **AI Proxy (Optional):** Standalone Cloudflare Worker (`workers/analyze/`) deployed under ResQNet's Cloudflare account with `GEMINI_API_KEY` set as a Worker Secret and `ALLOWED_ORIGIN` locked to ResQNet's production origin.
- **Database & Auth:** Cloud Firestore + Firebase Auth (`resqnet-ce2e5`), completely decoupled from the Worker.

---

## 16. Implementation Roadmap (Proposed — Not Authorized)

- **Phase 1.7:** Architecture approval, security review, and Cloudflare Worker account/policy sign-off.
- **Phase 1.8:** Implement standalone `/api/analyze` Cloudflare Worker proxy with Firebase JWT + Firestore role verification, PII redaction, and schema validation.
- **Phase 1.9:** Integrate optional *"Analyze Description (Advisory)"* button into `ReportsPage.tsx` with non-blocking fallback UI.
- **Phase 2.0:** End-to-end security testing (citizen `403` rejection, prompt injection, `429`/`503` fallback, zero PII leakage).
- **Phase 2.1:** Final production readiness & pre-deployment audit.

---

## 17. Unresolved Risks

1. **Gemini Free-Tier Longevity:** Google does not guarantee permanent free availability of `gemini-3.5-flash-lite` or static RPD/RPM limits.
2. **Free-Text PII Residual Risk:** Automated regex cannot guarantee 100% removal of Bangla/Banglish personal names embedded in `originalMessage` before hitting Google's unpaid tier.
3. **Cloudflare 10 ms CPU Cap:** Must verify during Phase 1.8 that RS256 JWKS verification + JSON parsing stays comfortably under `10 ms` CPU time (expected `1–3 ms` via native `crypto.subtle`).

---

## 18. Final Architecture Recommendation

Adopt the **AI-Optional, Coordinator-Triggered Hybrid Architecture** with **Firebase Spark** for core disaster operations and **Cloudflare Workers Free Plan + `gemini-3.5-flash-lite`** for optional, PII-stripped, advisory-only coordinator assistance—preserving a clean **AI-Disabled** fallback at all times.
