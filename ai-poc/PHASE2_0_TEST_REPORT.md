# ResQNet AI — Phase 2.0: Security, Reliability & Surge Test Report

**Date:** November 29, 2026  
**Test Suites:** [frontend/tests/workerProxy.test.ts](file:///e:/ResQqnet/frontend/tests/workerProxy.test.ts) (`17` tests) & [frontend/tests/aiAdvisoryIntegration.test.tsx](file:///e:/ResQqnet/frontend/tests/aiAdvisoryIntegration.test.tsx) (`4` tests)  
**Mode:** 100% Local / Mocked Gemini & Firestore REST (Zero external traffic, ৳0)

---

## 1. Test Coverage & Results

| Category | Scenarios Verified | Result |
| :--- | :--- | :---: |
| **Authentication** | Missing token (`401`), invalid JWT (`401`), expired JWT (`401`), revoked session (`401`), citizen role (`403`), valid RS256 coordinator (`200`) | **PASS** |
| **Input Security & PII** | Invalid `caseId` (`400`), oversized `>1500` chars (`400`), `<script>` & prompt injection neutralized, BD phone/email/NID redacted, uncertain redaction (`422`), Bangla/Banglish/English/Mixed accepted | **PASS** |
| **AI Response Validation** | Valid JSON (`200`), invalid JSON (`502`), invented coordinates/phone in output (`502`), unexpected extra fields (`502`) | **PASS** |
| **Failure Handling** | Missing `GEMINI_API_KEY` (`503`), `HTTP 503` (`503`), `AbortError` timeout (`504`), network error (`503`), `HTTP 429` (`429` + circuit breaker) | **PASS** |
| **Frontend Integration** | Non-coordinator blocked, unconfigured proxy returns safe unavailable message, `contact`/`medical_details`/`address_text` never sent, citizen UI renders `null` | **PASS** |
| **Surge & CPU Budget** | `10` concurrent requests (`10/10` `200`), `100` concurrent single-coordinator requests (`10` `200` + `90` `429` shed cleanly); entire 17-test suite (`~115` RS256 verifications) ran in `81 ms` (~`0.7 ms/req` CPU << `10 ms` Cloudflare Free cap) | **PASS** |
