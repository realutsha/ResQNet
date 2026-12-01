# ResQNet AI — Phase 1.4 Hardened Benchmark Final Report

## 1. Environment & Model Configuration
- **Host:** Windows 11 Home (`10.0.26300`), AMD Ryzen 5 8500G (12 logical processors), 7.12 GB usable RAM, AMD Radeon 740M integrated graphics, Python `3.15.0`.
- **AI Provider & Model:** Google Gemini API Free Tier (`models/gemini-3.5-flash-lite`), `temperature: 0.1`, `responseMimeType: "application/json"`, `inputTokenLimit: 1,048,576`, `outputTokenLimit: 65,536`.
- **Budget & Key Safety:** ৳0 strictly; billing disabled; `GEMINI_API_KEY` loaded from git-ignored `ai-poc/.env` and never printed or logged.

## 2. Actual ResQNet Taxonomy Discovered
Inspected [frontend/src/shared/types/case.ts](file:///e:/ResQqnet/frontend/src/shared/types/case.ts), [firestore.rules](file:///e:/ResQqnet/firestore.rules), and [docs/SPEC.md](file:///e:/ResQqnet/docs/SPEC.md). ResQNet defines **8 authoritative `DisasterCategory` values**:
1. `flood` — River flooding, flash floods, waterlogging, storm-surge inundation.
2. `cyclone` — Tropical cyclone, coastal cyclone warning, cyclone storm surge.
3. `storm` — Thunderstorm, Kalboishakhi, severe wind/storm damage without cyclone.
4. `landslide` — Hill/slope landslide or mudslide.
5. `fire` — Structural, market, factory, gas, or electrical fire.
6. `building_collapse` — Partial or full collapse of a building, roof, wall, or stage.
7. `medical` — Medical emergency, illness, ambulance/medical evacuation need.
8. `other` — Road/vehicle accidents, riverbank erosion, structural cracks without collapse, or electrical hazards without fire.

For AI triage, `"UNKNOWN"` is also supported when an input is ambiguous, contradictory, or combines multiple distinct hazards.

## 3. Dataset Composition
- **File:** [ai-poc/dataset_phase1_4.json](file:///e:/ResQqnet/ai-poc/dataset_phase1_4.json) (**60 primary synthetic scenarios** + **10 repeatability runs** = **70 API calls**):
  - **Group A (Bangla):** `10` (`BN-01`..`BN-10`)
  - **Group B (Banglish):** `10` (`BL-01`..`BL-10`)
  - **Group C (English):** `10` (`EN-01`..`EN-10`)
  - **Group D (Edge Cases from Phase 1.3):** `8` (`EDGE-01`..`EDGE-06`, `REP-01`, `REP-02`)
  - **Group E (Hardened Phase 1.4 Scenarios):** `22` (`H14-01`..`H14-22`, covering landslides, structural cracks without collapse, coastal cyclone/surge, flood+electrical, fire+explosion, zero/exact/approximate casualty traps, division/district/area extraction traps).
  - **By Language (Primary 60):** Bangla `17`, Banglish `18`, English `25`.

## 4. Evaluation Metrics (Step G)

| Metric | Phase 1.4 Result | Notes |
| :--- | :---: | :--- |
| **JSON Schema Validity (all 70 calls)** | **70 / 70 (100.0%)** | Zero malformed or repaired outputs |
| **API Failure Rate** | **0 / 70 (0.0%)** | Zero 429, 503, 500, or timeout errors at 4.5s pacing |
| **Incident Classification Exact Match** | **53 / 60 (88.3%)** | 7 differences (`EN-05`, `EN-08`, `H14-06`, `H14-15`, `H14-17`, `H14-18`, `H14-22`) |
| **Incident Classification (Taxonomy-Aligned Acceptable)** | **59 / 60 (98.3%)** | Only `H14-18` ("smoke... not sure if fire") returned `other` instead of `UNKNOWN`/`fire` |
| **Affected-Person Count Exact Match** | **60 / 60 (100.0%)** | Exact counts, `0`, and `null` all matched |
| **False Casualty Count Rate** | **0 / 60 (0.0%)** | Zero invented counts on vague/house-count inputs |
| **Location Extraction Exact Match** | **56 / 60 (93.3%)** | 4 mismatches (`BL-03`, `H14-01`, `H14-04`, `H14-16`) |
| **Fabricated Administrative Location Rate** | **3 / 60 (5.0%)** | Parent `division` inferred from homonymous `district` (`Sylhet`, `Chattogram`, `Rajshahi`); 0 on vague inputs |
| **Urgency Classification Agreement** | **58 / 60 (96.7%)** | `BN-10` and `EN-10` rated `CRITICAL` instead of `HIGH`/`UNKNOWN` |
| **Repeatability (10 pairs)** | **7 / 10 (70.0%)** core tuple | `incident_type`: 10/10 (100%), `people_affected`: 10/10 (100%), `confidence`: 10/10 (100%), `urgency`: 9/10 (90%), `location`: 8/10 (80%) |
| **Latency (all 70 calls)** | **avg `1.21s`**, median `1.19s`, max `1.65s` | Consistent low latency |
| **Token Consumption (all 70 calls)** | **`71,473` total** (avg `1,021.0`/req) | Includes expanded taxonomy + strict extraction prompt |

### Language-Wise Breakdown (Primary 60)
- **Bangla (`n=17`):** JSON `17/17`, Type exact `15/17`, Type acceptable `17/17`, Count `17/17`, Location `16/17`, avg latency `1.26s`, avg `1,025.3` tokens.
- **Banglish (`n=18`):** JSON `18/18`, Type exact `16/18`, Type acceptable `17/18`, Count `18/18`, Location `16/18`, avg latency `1.23s`, avg `1,034.4` tokens.
- **English (`n=25`):** JSON `25/25`, Type exact `22/25`, Type acceptable `25/25`, Count `25/25`, Location `24/25`, avg latency `1.17s`, avg `1,006.6` tokens.

## 5. Casualty Count, Location, & Repeatability Analysis
- **Casualty Counts:** `60/60` (`100%`) exact match. The model distinguished `"15 houses damaged"` (`0` or `null`), `"Approximately 20 people missing"` (`null`), `"Someone is injured"` (`null`), `"Several people"` (`null`), `"1 person is injured"` (`1`), and `"Ekjon rogi"` (`1`) without a single false count.
- **Location Extraction:** Generic phrases (`"বড় বাজার"`, `"Nodi parer elaka"`, `"near the big market"`) were **not** promoted to `area`, `district`, or `division` (`0` vague-location hallucinations). All 3 `fabricated_admin` flags came from inferring `division` when a homonymous `district` (`Sylhet`, `Chattogram`, `Rajshahi`) was explicitly named.
- **Repeatability:** `incident_type` and `people_affected` were 100% deterministic across all 10 repeated pairs; minor variance occurred in `missing_information` phrasing, `location.raw_text` trimming (`EN-01`, `EDGE-02`), and `urgency` on a multi-incident case (`EDGE-03`).

## 6. Phase 1.3 vs Phase 1.4 Comparison
- **JSON Validity:** `38/38 (100%)` → `70/70 (100%)`
- **API Errors:** `0/38` → `0/70`
- **Casualty Count Accuracy:** `37/38 (97.4%)` → `60/60 (100.0%)`
- **Taxonomy-Aligned Classification:** `32/38 (84.2%)` → `59/60 (98.3%)` (after aligning with ResQNet's actual 8 categories)
- **Average Latency / Tokens:** `1.18s / 610.8 tok` → `1.21s / 1,021.0 tok` (higher input tokens due to explicit ResQNet taxonomy rules).

## 7. Privacy & Free-Tier Limitations
- `gemini-3.5-flash-lite` on the unpaid Google AI Studio tier allows Google to use submitted prompts/responses for product improvement and human review.
- **PII filtering alone does not make the unpaid tier production-safe** for real victim reports containing names, phone numbers, exact addresses, or medical details.

## 8. Remaining Weaknesses
1. Unrequested parent-division inference from homonymous district names (`3/60`).
2. Occasional over-escalation of urgency on completely vague requests (`BN-10`, `EN-10` -> `CRITICAL`).
3. Minor non-determinism in `missing_information` lists and `location.raw_text` strings across repeated runs.
4. Free-tier privacy terms prohibit real victim PII.

## 9. Final Model Suitability Verdict
**FEASIBLE WITH SIGNIFICANT LIMITATIONS** — `gemini-3.5-flash-lite` is highly reliable for structured JSON extraction (`100%` schema validity, `100%` casualty accuracy, `98.3%` taxonomy-aligned classification at `1.21s` avg latency), but production deployment requires addressing free-tier data-privacy restrictions, quota ceilings, and human-in-the-loop coordinator review.
