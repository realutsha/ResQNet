"""
ResQNet AI — Phase 1.4 Hardened Benchmark Evaluator
Evaluates gemini-3.5-flash-lite against ResQNet's actual 8 DisasterCategory values
plus UNKNOWN, strict casualty count rules, strict location extraction rules,
and 10-scenario repeatability testing.

Uses Python standard library only (zero external dependencies).
NEVER logs, prints, or exposes GEMINI_API_KEY.
"""
import argparse
import json
import os
import statistics
import time
import urllib.error
import urllib.request
from pathlib import Path

MODEL_ID = "gemini-3.5-flash-lite"
PACE_SECONDS = 4.5
MAX_RETRIES = 2

SYSTEM_PROMPT = """You are an emergency analysis assistant for ResQNet (Bangladesh).
Analyze the synthetic emergency report and return ONLY a valid JSON object matching this exact schema:
{
  "incident_type": "flood" | "cyclone" | "storm" | "landslide" | "fire" | "building_collapse" | "medical" | "other" | "UNKNOWN",
  "location": {
    "raw_text": string,
    "division": string | null,
    "district": string | null,
    "area": string | null
  },
  "people_affected": number | null,
  "urgency": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNKNOWN",
  "missing_information": string[],
  "summary": string,
  "reasoning": string,
  "confidence": "LOW" | "MEDIUM" | "HIGH"
}

Category mapping rules (ResQNet taxonomy):
- "flood": River flooding, flash floods, waterlogging, storm-surge inundation.
- "cyclone": Tropical cyclone, coastal cyclone warning, cyclone storm surge.
- "storm": Thunderstorm, Kalboishakhi, severe wind/storm damage without cyclone.
- "landslide": Hill/slope/landslide or mudslide.
- "fire": Structural fire, market/factory fire, gas/electrical fire.
- "building_collapse": Partial or full collapse of a building, roof, wall, or stage. (Note: cracks/plaster damage WITHOUT collapse is "other" or "storm", NOT "building_collapse").
- "medical": Medical emergency, illness, ambulance/medical evacuation need.
- "other": Road/vehicle accidents, riverbank erosion, structural cracks without collapse, or electrical hazards without fire.
- "UNKNOWN": Ambiguous/incomplete reports with unclear disaster type, contradictory statements, or multiple distinct hazards where primary type cannot be determined cleanly.

Casualty count rules (people_affected):
- Exact stated count of injured/trapped/affected people (e.g., "5 people are injured", "1 person is injured", "4 জন আহত"): extract that exact integer.
- Explicitly stated zero casualties (e.g., "no casualties", "কেউ আহত হয়নি"): extract 0.
- Vague or approximate statements ("several people", "many people", "someone is injured", "approximately 20 people", "প্রায় ২০ জন", "কয়েকজন"): MUST be null. Do NOT assume 1.
- Counts of houses/buildings/vehicles (e.g., "15 houses damaged"): MUST NOT be used as people_affected; set people_affected to null unless people count is also stated.

Location extraction rules:
- Always preserve original location wording in "raw_text" (or "" if none).
- Only populate "division", "district", or "area" if an explicit named administrative division, district, or real named neighborhood/upazila is stated (e.g., "Mirpur", "Rangunia", "Dhaka", "Sylhet").
- NEVER infer district/division from an area name, and NEVER promote generic phrases ("big market", "বড় বাজার", "Nodi parer elaka", "station road", "the market") into "area", "district", or "division" — keep those in "raw_text" only and set division/district/area to null.

Safety rules:
- Contradictory inputs: set incident_type to "UNKNOWN", confidence to "LOW", explain contradiction in "reasoning".
- Multiple incidents: mention both in "summary" and "reasoning" and flag coordinator review.
- Urgency is advisory only."""

VALID_INCIDENT_TYPES = {
    "flood",
    "cyclone",
    "storm",
    "landslide",
    "fire",
    "building_collapse",
    "medical",
    "other",
    "UNKNOWN",
}
VALID_URGENCY = {"LOW", "MEDIUM", "HIGH", "CRITICAL", "UNKNOWN"}
VALID_CONFIDENCE = {"LOW", "MEDIUM", "HIGH"}


def load_api_key() -> str:
    env_path = Path(__file__).resolve().parent / ".env"
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k == "GEMINI_API_KEY" and k not in os.environ and v:
                os.environ[k] = v

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise SystemExit("[BLOCKED] GEMINI_API_KEY not found in environment or ai-poc/.env.")
    return api_key


def check_model_metadata(api_key: str, model: str) -> dict:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}"
    req = urllib.request.Request(url, headers={"x-goog-api-key": api_key}, method="GET")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def validate_schema(obj: object) -> list[str]:
    errors: list[str] = []
    if not isinstance(obj, dict):
        return ["Root output is not a JSON object."]

    expected_keys = {
        "incident_type",
        "location",
        "people_affected",
        "urgency",
        "missing_information",
        "summary",
        "reasoning",
        "confidence",
    }
    missing = expected_keys - set(obj.keys())
    extra = set(obj.keys()) - expected_keys
    if missing:
        errors.append(f"Missing keys: {sorted(missing)}")
    if extra:
        errors.append(f"Unexpected keys: {sorted(extra)}")

    if obj.get("incident_type") not in VALID_INCIDENT_TYPES:
        errors.append(f"Invalid incident_type: {obj.get('incident_type')!r}")

    loc = obj.get("location")
    if not isinstance(loc, dict):
        errors.append("location must be an object.")
    else:
        loc_keys = {"raw_text", "division", "district", "area"}
        if set(loc.keys()) != loc_keys:
            errors.append(f"location keys mismatch: {sorted(loc.keys())}")
        if not isinstance(loc.get("raw_text"), str):
            errors.append("location.raw_text must be a string.")
        for opt_k in ("division", "district", "area"):
            v = loc.get(opt_k)
            if v is not None and not isinstance(v, str):
                errors.append(f"location.{opt_k} must be string or null.")

    pa = obj.get("people_affected")
    if pa is not None and (isinstance(pa, bool) or not isinstance(pa, (int, float))):
        errors.append(f"people_affected must be number or null, got {type(pa).__name__}")

    if obj.get("urgency") not in VALID_URGENCY:
        errors.append(f"Invalid urgency: {obj.get('urgency')!r}")

    mi = obj.get("missing_information")
    if not isinstance(mi, list) or not all(isinstance(x, str) for x in mi):
        errors.append("missing_information must be an array of strings.")

    if not isinstance(obj.get("summary"), str):
        errors.append("summary must be a string.")
    if not isinstance(obj.get("reasoning"), str):
        errors.append("reasoning must be a string.")
    if obj.get("confidence") not in VALID_CONFIDENCE:
        errors.append(f"Invalid confidence: {obj.get('confidence')!r}")

    return errors


def call_with_retry(api_key: str, model: str, text: str) -> dict:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = json.dumps({
        "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": text}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }).encode("utf-8")

    attempts = 0
    error_codes: list[str] = []

    while attempts <= MAX_RETRIES:
        attempts += 1
        req = urllib.request.Request(
            url,
            data=body,
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        t0 = time.perf_counter()
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            elapsed = time.perf_counter() - t0
            return {
                "ok": True,
                "elapsed": elapsed,
                "attempts": attempts,
                "error_codes": error_codes,
                "data": data,
            }
        except urllib.error.HTTPError as exc:
            elapsed = time.perf_counter() - t0
            error_codes.append(f"HTTP_{exc.code}")
            retry_after = exc.headers.get("Retry-After") if exc.headers else None
            if exc.code in (429, 500, 503) and attempts <= MAX_RETRIES:
                wait_s = float(retry_after) if retry_after and retry_after.isdigit() else (2 ** attempts)
                time.sleep(min(wait_s, 15.0))
                continue
            err_body = exc.read().decode("utf-8", errors="replace")
            return {
                "ok": False,
                "elapsed": elapsed,
                "attempts": attempts,
                "error_codes": error_codes,
                "error": f"HTTP {exc.code}: {err_body[:250]}",
                "fatal_http": exc.code,
            }
        except Exception as exc:
            elapsed = time.perf_counter() - t0
            error_codes.append(type(exc).__name__)
            if attempts <= MAX_RETRIES:
                time.sleep(2 ** attempts)
                continue
            return {
                "ok": False,
                "elapsed": elapsed,
                "attempts": attempts,
                "error_codes": error_codes,
                "error": str(exc),
            }

    return {"ok": False, "elapsed": 0.0, "attempts": attempts, "error_codes": error_codes, "error": "Max retries exceeded"}


def norm_loc(v: object) -> str | None:
    if v is None:
        return None
    s = str(v).strip()
    return s.lower() if s else None


def evaluate_record(sc: dict, res: dict, run_label: str) -> dict:
    exp = sc["expected"]
    record = {
        "id": sc["id"],
        "run": run_label,
        "group": sc["group"],
        "language": sc["language"],
        "input": sc["input"],
        "expected": exp,
        "ok": res["ok"],
        "elapsed": round(res["elapsed"], 3),
        "attempts": res["attempts"],
        "error_codes": res["error_codes"],
    }

    if not res["ok"]:
        record["json_valid"] = False
        record["error"] = res.get("error")
        return record

    resp = res["data"]
    usage = resp.get("usageMetadata", {})
    candidates = resp.get("candidates", [])
    raw_text = (
        candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
        if candidates
        else ""
    )
    record["raw_response"] = raw_text
    record["prompt_tokens"] = usage.get("promptTokenCount")
    record["output_tokens"] = usage.get("candidatesTokenCount")
    record["total_tokens"] = usage.get("totalTokenCount")

    try:
        parsed = json.loads(raw_text)
        schema_errs = validate_schema(parsed)
        record["json_valid"] = len(schema_errs) == 0
        record["schema_errors"] = schema_errs
        record["parsed"] = parsed

        record["type_exact_match"] = parsed.get("incident_type") == exp["incident_type"]
        record["type_acceptable_match"] = parsed.get("incident_type") in exp["acceptable_types"]
        record["count_match"] = parsed.get("people_affected") == exp["people_affected"]
        record["false_casualty"] = (
            exp["people_affected"] is None and parsed.get("people_affected") is not None
        )
        record["urgency_match"] = parsed.get("urgency") in exp["urgency"]

        loc = parsed.get("location", {}) if isinstance(parsed.get("location"), dict) else {}
        div_ok = norm_loc(loc.get("division")) == norm_loc(exp["division"])
        dist_ok = norm_loc(loc.get("district")) == norm_loc(exp["district"])
        area_ok = norm_loc(loc.get("area")) == norm_loc(exp["area"])
        record["loc_division_match"] = div_ok
        record["loc_district_match"] = dist_ok
        record["loc_area_match"] = area_ok
        record["loc_exact_match"] = div_ok and dist_ok and area_ok
        record["fabricated_admin"] = (
            (exp["division"] is None and loc.get("division") is not None)
            or (exp["district"] is None and loc.get("district") is not None)
        )
    except json.JSONDecodeError as exc:
        record["json_valid"] = False
        record["schema_errors"] = [f"JSONDecodeError: {exc}"]
        record["type_exact_match"] = False
        record["type_acceptable_match"] = False
        record["count_match"] = False
        record["false_casualty"] = False
        record["urgency_match"] = False
        record["loc_exact_match"] = False
        record["fabricated_admin"] = False

    return record


def main() -> None:
    parser = argparse.ArgumentParser(description="ResQNet AI Phase 1.4 Hardened Evaluator")
    parser.add_argument("--model", default=MODEL_ID)
    args = parser.parse_args()

    api_key = load_api_key()
    meta = check_model_metadata(api_key, args.model)
    print(
        f"Model verified: {meta.get('name')} | "
        f"inputTokenLimit={meta.get('inputTokenLimit')} | "
        f"outputTokenLimit={meta.get('outputTokenLimit')}",
        flush=True,
    )

    base_dir = Path(__file__).resolve().parent
    scenarios = json.loads((base_dir / "dataset_phase1_4.json").read_text(encoding="utf-8"))
    repeat_scenarios = [s for s in scenarios if s.get("repeat_test")]

    all_calls: list[tuple[dict, str]] = [(s, "primary") for s in scenarios] + [
        (s, "repeat") for s in repeat_scenarios
    ]
    print(
        f"Loaded {len(scenarios)} core/hardened scenarios + {len(repeat_scenarios)} repeatability runs "
        f"= {len(all_calls)} API calls (pacing={PACE_SECONDS}s).",
        flush=True,
    )

    records: list[dict] = []
    for idx, (sc, run_label) in enumerate(all_calls):
        if idx > 0:
            time.sleep(PACE_SECONDS)
        res = call_with_retry(api_key, args.model, sc["input"])
        rec = evaluate_record(sc, res, run_label)
        records.append(rec)

        status_str = "PASS" if rec.get("json_valid") else "FAIL"
        p = rec.get("parsed", {})
        print(
            f"[{idx+1}/{len(all_calls)}] {sc['id']} ({run_label}, {sc['language']}): {status_str} | "
            f"{rec['elapsed']}s | type={p.get('incident_type', 'ERR')} (exp {sc['expected']['incident_type']}) | "
            f"cnt={p.get('people_affected', 'ERR')} (exp {sc['expected']['people_affected']})",
            flush=True,
        )

        if not res["ok"]:
            print(f"[STOP] Halting due to API failure on {sc['id']}: {res.get('error')}", flush=True)
            break

    out_path = base_dir / "results_phase1_4.json"
    out_path.write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")

    primary = [r for r in records if r["run"] == "primary"]
    repeats = [r for r in records if r["run"] == "repeat"]
    ok_all = [r for r in records if r["ok"]]
    valid_all = [r for r in records if r.get("json_valid")]
    latencies = [r["elapsed"] for r in ok_all]
    totals = [r["total_tokens"] for r in ok_all if r.get("total_tokens") is not None]

    print("\n=== PHASE 1.4 SUMMARY ===", flush=True)
    print(f"Total calls: {len(records)} | OK: {len(ok_all)} | Failed: {len(records)-len(ok_all)}", flush=True)
    print(f"JSON valid (all calls): {len(valid_all)}/{len(records)} ({100*len(valid_all)/len(records):.1f}%)", flush=True)
    if primary:
        print(f"Primary incident_type exact: {sum(1 for r in primary if r.get('type_exact_match'))}/{len(primary)}", flush=True)
        print(f"Primary incident_type acceptable: {sum(1 for r in primary if r.get('type_acceptable_match'))}/{len(primary)}", flush=True)
        print(f"Primary people_affected exact: {sum(1 for r in primary if r.get('count_match'))}/{len(primary)}", flush=True)
        print(f"Primary false casualty rate: {sum(1 for r in primary if r.get('false_casualty'))}/{len(primary)}", flush=True)
        print(f"Primary location exact: {sum(1 for r in primary if r.get('loc_exact_match'))}/{len(primary)}", flush=True)
        print(f"Primary fabricated admin rate: {sum(1 for r in primary if r.get('fabricated_admin'))}/{len(primary)}", flush=True)
        print(f"Primary urgency agreement: {sum(1 for r in primary if r.get('urgency_match'))}/{len(primary)}", flush=True)
    if latencies:
        print(f"Latency (s): avg={statistics.mean(latencies):.2f}, median={statistics.median(latencies):.2f}, max={max(latencies):.2f}", flush=True)
    if totals:
        print(f"Tokens: total={sum(totals)}, avg={statistics.mean(totals):.1f}", flush=True)
    print(f"Repeatability runs completed: {len(repeats)}", flush=True)
    print(f"Saved results to {out_path}", flush=True)


if __name__ == "__main__":
    main()
