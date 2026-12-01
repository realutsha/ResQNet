# ResQNet AI — Phase 1.5: Zero-Cost Production Feasibility, Privacy & Reliability Audit

**Date:** November 29, 2026  
**Author:** Antigravity (Audit Mode Only)  
**Budget Constraint:** **৳0 STRICT** (Development, Testing, Hosting, Production, Long-Term Operation)  
**Scope:** Audit of Phases 1.1–1.4, provider documentation, and ResQNet architecture. Zero production code modified; zero live API calls executed.

---

## 1. Executive Summary

Under a strict **৳0 permanent budget**, ResQNet **cannot** rely on AI as a mandatory or real-time dependency, nor can it send real citizen Personally Identifiable Information (PII) to Google's unpaid Gemini API tier. However, **ResQNet AI is viable as an optional, coordinator-triggered, strictly PII-free advisory helper** layered alongside ResQNet's already complete deterministic Firebase Spark platform.

- **Verdict:** **CONDITIONAL GO** — Possible with clearly documented restrictions (AI-optional architecture, server-side key proxy, strict PII exclusion, coordinator-only invocation, and non-blocking deterministic fallback).

---

## 2. Previous Phase Results Reference

| Phase | Scope / Runtime | Key Verified Outcome |
| :--- | :--- | :--- |
| **Phase 1.1** | Local Ollama (`qwen3:0.6b`) on Windows 11 (`7.12 GB` usable RAM, `1.07–1.59 GB` free) | **MODEL NOT FEASIBLE** — Halted at `2.00 GB` memory-safety gate; user confirmed no more RAM could be freed. |
| **Phase 1.2** | Gemini API Free Tier (`gemini-2.5-flash`, `3.8-flash`, `3.5-flash-lite`) — 4 scenarios | `2.5-flash` returned `404` (retired for new users); `3.8-flash` hit `60s` timeout and `503` high-demand errors; `3.5-flash-lite` passed `4/4` JSON (`1.27s` avg). |
| **Phase 1.3** | `gemini-3.5-flash-lite` — 38 synthetic scenarios (`4.5s` pacing) | `38/38` (`100%`) JSON valid; `0` API errors; `1.18s` avg latency; `32/38` type match; `37/38` count match. |
| **Phase 1.4** | `gemini-3.5-flash-lite` — 60 scenarios + 10 repeatability runs = 70 calls (`4.5s` pacing) | `70/70` (`100%`) JSON valid; `0/70` API errors; `1.21s` avg latency; `59/60` (`98.3%`) taxonomy-aligned type match; `60/60` (`100%`) count match; `3/60` (`5%`) parent-division inference; `7/10` (`70%`) core-tuple repeatability. |

---

## 3. Zero-Cost Sustainability Analysis

### Verified Facts
1. **Firebase Spark Plan (৳0):** Includes Firebase Auth, Cloud Firestore (50K reads/day, 20K writes/day, 20K deletes/day, 1 GiB storage), and Firebase Hosting. Cloud Functions are **not** available on Spark.
2. **Vercel Hobby Plan (৳0):** Includes `1,000,000` serverless function invocations/month, `4` CPU-hours/month, `360 GB-hours` memory, `100 GB` Fast Data Transfer; pauses upon cap exhaustion rather than billing overages. **Restriction:** Strictly for **personal / non-commercial use** per Vercel's Terms of Service; commercial or paid organizational deployments violate Hobby terms and risk suspension.
3. **Google Gemini API Free Tier (৳0):** Available via Google AI Studio without billing/credit card. Quotas (RPM, TPM, RPD) are enforced **per Google Cloud project** (not per API key) and dynamically adjusted by Google. Exceeding limits returns `HTTP 429 RESOURCE_EXHAUSTED`.
4. **Model Lifespan Volatility:** Observed in Phase 1.2—`gemini-2.5-flash` returned `HTTP 404` for new users, and `gemini-3.8-flash` returned `HTTP 503` under demand spikes.

### Assumptions & Sustainability Risks
- **No Permanent Free-Tier Guarantee:** Google does not contractually guarantee perpetual free availability, fixed RPD/RPM, or continued availability of `gemini-3.5-flash-lite`.
- **Disaster Surge Risk:** During an actual Bangladesh flood or cyclone, hundreds of concurrent citizen reports could exhaust a single project's free-tier RPM/RPD within minutes.
- **Implication:** AI **must never** sit on the critical citizen intake path. Quota exhaustion must cleanly degrade to ResQNet's deterministic intake without blocking submissions.

---

## 4. Privacy & Security Audit

### Verified Facts
1. **Unpaid Gemini API Data-Use Terms:** Under Google's Gemini API Additional Terms of Service for **Unpaid Services**, submitted prompts/responses **may be used by Google to improve products and ML models and may be read by human reviewers** (disconnected from account/key). Google explicitly states: *"Do not submit sensitive, confidential, or personal information to the Unpaid Services."*
2. **ResQNet Victim PII:** `/cases/{caseId}` documents contain victim names, Bangladesh phone numbers (`01[3-9]...`), exact addresses, landmarks, and `peopleAffected.medical_details`.
3. **Client Bundle Exposure:** Putting `GEMINI_API_KEY` in any `VITE_*` variable exposes the key to anyone inspecting the browser bundle, risking instant quota theft.
4. **Firestore Rules Compatibility:** Existing [firestore.rules](file:///e:/ResQqnet/firestore.rules) strictly isolate `/cases` to owners and verified coordinators (`isCoordinator()`) and keep `/public_cases` and `/public_tracking` free of PII.

### Audit Conclusions
- **Real PII Prohibition:** Sending raw citizen reports (names, phones, exact addresses, medical details) to the unpaid Gemini API **violates Google's Unpaid Services terms and ResQNet's privacy invariants**.
- **PII Filtering Alone Is Insufficient:** Regex/keyword redaction reduces risk but cannot guarantee 100% removal of free-text names or landmarks written in Bangla/Banglish. Therefore, **if free-tier AI is used at all, it must only process anonymized, non-identifying incident summaries (or synthetic/redacted text) explicitly reviewed/triggered by a coordinator—never raw medical or contact fields**.
- **Key Protection:** `GEMINI_API_KEY` must live **only** in a server-side environment (e.g., Vercel Serverless Function `/api/analyze`) that validates the caller's Firebase Auth ID token and coordinator status before calling Gemini.

---

## 5. Reliability Assessment

Based on Phase 1.4 (`70` calls on `gemini-3.5-flash-lite` at `4.5s` pacing):
- **JSON Formatting:** `70/70` (`100%`) valid JSON with `responseMimeType: "application/json"`. Still requires runtime schema validation (`zod`/type guards) because LLMs are probabilistic.
- **Language Consistency (Bangla / Banglish / English):**
  - Bangla (`n=17`): `17/17` acceptable type, `17/17` count, `16/17` location.
  - Banglish (`n=18`): `17/18` acceptable type, `18/18` count, `16/18` location.
  - English (`n=25`): `25/25` acceptable type, `25/25` count, `24/25` location.
  - *(Note: 60 synthetic scenarios are a benchmark sample, not proof of accuracy across all regional dialects or noisy real-world SMS/voice transcripts.)*
- **Hallucinations Observed:** `0` fabricated counts (`0/60`), `0` vague-location promotions, but `3/60` (`5%`) unrequested parent-`division` inferences from homonymous districts (`Sylhet`, `Chattogram`, `Rajshahi`), and `2/60` urgency over-escalations (`BN-10`, `EN-10` → `CRITICAL` on vague text).
- **Repeatability:** `10/10` on `incident_type` and `people_affected`, `9/10` on `urgency`, `8/10` on `location`, `7/10` on full core tuple.
- **Failure Handling:** Transient `429`, `503`, `500`, or network timeouts must be handled with max 2 retries + immediate fallback message: *"AI analysis temporarily unavailable. Continue with the normal emergency reporting process."*

---

## 6. Emergency Safety Assessment

| Safety Invariant | Compliance Requirement |
| :--- | :--- |
| **Never determine severity alone** | `urgency` from AI is displayed strictly as an advisory suggestion; Firestore `priority` remains `UNASSESSED` (`priorityOrigin: "SYSTEM"`) until a human coordinator sets it (`priorityOrigin: "HUMAN"` with reason). |
| **Never invent locations/coordinates** | AI never outputs `lat`/`lng`; coordinates come only from user/GPS/district selection. Unrecognized admin fields remain `null`. |
| **Never auto-dispatch or auto-reject** | AI has zero write access to `/cases`, `/resources`, or `/audit_logs`. |
| **Human coordinator final authority** | Coordinator explicitly clicks to apply or ignore any AI suggestion; audit logs record the human actor's UID and reason. |
| **AI-independent intake** | Citizen `/report`, `/track`, `/map`, and `/resources` operate 100% without AI. |

---

## 7. Architecture Comparison (Under Permanent ৳0 Constraint)

| Option | Cost | Works on Current Host / Spark? | Privacy | Reliability Under Surge | Verdict |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **1. External Free-Tier AI (Always-On Citizen Intake)** | ৳0 | Needs server proxy (Vercel Hobby) | **High Risk** (sends raw citizen text to unpaid tier) | **Low** (exhausts RPD/RPM on surge) | **Rejected** |
| **2. Local AI (Ollama / llama.cpp)** | ৳0 | **No** (1.07–1.59 GB free RAM failed 2 GB gate in Phase 1.1) | **High** (stays local) | **Low** on 8 GB PC | **Rejected for current HW** |
| **3. Hybrid AI + Deterministic Rules (Coordinator-Only)** | ৳0 | Yes (Vercel Hobby proxy + Spark) | **Manageable** (PII fields excluded; redacted text only) | **High** (deterministic core unaffected if AI hits 429/503) | **Viable** |
| **4. AI-Optional Architecture (Deterministic Core + Optional Advisory AI)** | ৳0 | Yes (100% Spark core + optional `/api/analyze`) | **Highest** (works with AI disabled; strict PII strip when enabled) | **Highest** (zero single point of failure) | **Recommended** |

---

## 8. Recommended Architecture

**AI-Optional, Coordinator-Triggered Hybrid Architecture (৳0):**

1. **Deterministic Core (100% Always-On, Firebase Spark):**
   - Victim reporting (`/report`), tracking (`/track`), map (`/map`), resource inventory (`/resources`), and coordinator triage (`/coordinator`, `/reports`) run entirely on Firebase Auth + Cloud Firestore + deterministic rules with **zero AI calls**.
2. **Optional Advisory AI Helper (Coordinator-Only, Non-Blocking):**
   - Triggered **only** by an authenticated coordinator clicking *"Analyze Description (Advisory)"* on an incident (never automatically on citizen submission, saving >90% of free-tier quota).
   - Frontend strips `contact` (`name`, `phone`, `alternate_contact`), `medical_details`, and exact `address_text` before calling a server-side endpoint (Vercel Serverless Function `/api/analyze`, non-commercial Hobby tier, holding `GEMINI_API_KEY`).
   - Server validates Firebase ID token + coordinator role, calls `gemini-3.5-flash-lite` (`temperature: 0.1`, `responseMimeType: "application/json"`), validates the JSON schema with strict type/enum checks, and returns **advisory-only** suggestions (`incident_type`, `urgency`, `missing_information`, `summary`, `reasoning`, `confidence`).
   - If Gemini returns `429`, `503`, `404`, timeout, or invalid JSON—or if `GEMINI_API_KEY` is removed—the UI displays *"AI analysis temporarily unavailable"* while all coordinator triage actions remain fully functional.

---

## 9. Known Limitations & Unresolved Risks

1. **Free-Tier Policy & Quota Volatility:** Google can deprecate `gemini-3.5-flash-lite` (as seen with `gemini-2.5-flash`) or tighten free-tier RPD/RPM at any time without notice.
2. **Unpaid Data-Use Terms:** Free-tier prompts/responses are subject to Google product-improvement/human-review terms; real victim PII must never be transmitted.
3. **Vercel Hobby Non-Commercial Clause:** Free Vercel serverless hosting is limited to non-commercial / personal projects; if ResQNet operates as an official commercial or institutional service, Vercel Hobby terms would not apply.
4. **No Automated PII Sanitization Guarantee:** Bangla/Banglish free text can still embed names or phone numbers inside `originalMessage`; deterministic phone/digit masking + coordinator-only invocation mitigates but does not mathematically eliminate leakage risk.
5. **Minor Model Imperfections:** `5%` parent-division inference (`3/60`), occasional urgency over-escalation on vague inputs (`2/60`), and `70%` full-tuple repeatability across identical prompts.

---

## 10. Go / No-Go Production Recommendation

### **CONDITIONAL GO**
**ResQNet AI is feasible at ৳0 ONLY under these mandatory conditions:**
1. **AI-Optional & Non-Blocking:** ResQNet's emergency reporting and coordinator workflows must remain 100% functional when AI is disabled, rate-limited, or unavailable.
2. **Coordinator-Only & Advisory-Only:** Never run AI automatically on citizen submissions; never let AI modify Firestore `status`, `priority`, `location`, or `resources` without explicit human confirmation.
3. **Strict PII Exclusion:** Never send victim names, phone numbers, exact addresses, or medical details to the unpaid Gemini API; apply deterministic phone/number redaction on `originalMessage` before any AI call.
4. **Server-Side Key Isolation:** Never place `GEMINI_API_KEY` in `VITE_*` frontend variables; use an authenticated server-side endpoint (respecting hosting non-commercial terms).
5. **Accept Zero SLA:** Acknowledge that free-tier quotas and model availability carry no uptime or permanence guarantee; if free-tier access ends, disable the optional AI button without impacting ResQNet operations.
