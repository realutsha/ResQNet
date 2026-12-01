# ResQNet AI — Phase 2.3: Infrastructure Verification Report

**Date:** November 29, 2026  
**Budget:** ৳0 Permanent | **Deployment Status:** Not Deployed

---

## 1. Cloudflare Worker Configuration (`workers/analyze/wrangler.toml`)
- **Runtime:** Cloudflare Workers Free Plan (`compatibility_date = "2024-11-01"`).
- **Non-Secret Vars:** `FIREBASE_PROJECT_ID = "resqnet-ce2e5"`, `GEMINI_MODEL = "gemini-3.5-flash-lite"`, `ALLOWED_ORIGIN = "http://localhost:5173"` (update to production origin at deploy time).
- **Secrets:** `GEMINI_API_KEY` reserved exclusively for `wrangler secret put GEMINI_API_KEY`.
- **CPU & Memory Limits:**
  - Free Plan limits: `10 ms` CPU time/invocation, `128 MB` isolate memory, `100,000 req/day`, `50` subrequests/request.
  - Observed local execution: `~0.7–2.2 ms/request` CPU (including RS256 WebCrypto verification, PII redaction, and schema validation), well within `10 ms`.
- **Rate Limiting:** Per-coordinator sliding window (`10 req/60s`) + 60s global `429` circuit breaker in `rateLimit.ts`.

## 2. Firebase Spark & Emulator Verification
- **Spark Compatibility:** Core ResQNet uses Auth, Cloud Firestore (`50K` reads, `20K` writes, `1 GiB`), and Hosting (`10 GB`, `360 MB/day`) — 0 Cloud Functions, 0 Firebase Storage, 0 paid Blaze features.
- **Configuration Files Verified:** [firebase.json](file:///e:/ResQqnet/firebase.json), [firestore.rules](file:///e:/ResQqnet/firestore.rules), [firestore.indexes.json](file:///e:/ResQqnet/firestore.indexes.json) (7 composite indexes).
- **Firebase Emulator & Java Check:** `java -version` returned `JAVA_UNAVAILABLE`. Per policy (*install Java only if necessary, safe, and free; do not modify host/production config unnecessarily*), Java was not installed on this host. `npm.cmd run test:rules` executed `60/60` static/AST rules assertions cleanly. Live emulator execution remains a documented pre-deployment step on a JRE-enabled CI/dev host (`firebase emulators:exec --only firestore "cd frontend && npm.cmd run test:rules"`).

## 3. Gemini Model Availability & Quota Restrictions
- **Verified Model:** `models/gemini-3.5-flash-lite` (Free Tier: `1,048,576` input tokens, `65,536` output tokens).
- **Quotas & Terms:** Project-wide free-tier RPM/RPD without SLA; unpaid terms allow Google product improvement and human review, prohibiting real victim PII.

## 4. Zero-Cost Operational Compliance
- **Total Monthly Infrastructure Cost:** **৳0** (Firebase Spark + Cloudflare Workers Free + Gemini Free Tier + OpenStreetMap/Leaflet).
- **No Production Deployments Performed:** Verified zero deploys to Cloudflare, Firebase, Vercel, or GitHub.
