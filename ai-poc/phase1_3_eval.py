"""
ResQNet AI — Phase 1.3 Extended Reliability, Accuracy & Failure-Handling Evaluator
Runs 30 core synthetic scenarios + 8 edge/repeat scenarios against Gemini free tier.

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
  "incident_type": "FIRE" | "FLOOD" | "ACCIDENT" | "MEDICAL" | "OTHER" | "UNKNOWN",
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

Strict rules:
- Unknown information MUST remain null or "UNKNOWN".
- NEVER invent locations, divisions, districts, or areas not explicitly stated.
- Affected-person count rules:
  * Exact stated count (e.g. "2 children", "5 injured"): extract that exact number.
  * Vague or unconfirmed statements ("several people", "some", "someone is injured", "keu ekjon", "few families"): set people_affected to null. Do NOT assume 1.
- If the report contains contradictory statements (e.g. "fire broke out" AND "no fire, only smoke"), set incident_type to "UNKNOWN", confidence to "LOW", and explain the contradiction in "reasoning".
- If multiple distinct incidents are reported together (e.g. flood AND fire), mention BOTH in "summary" and "reasoning" and flag coordinator review.
- Urgency is advisory only. Never reject reports or claim rescue completion."""

VALID_INCIDENT_TYPES = {"FIRE", "FLOOD", "ACCIDENT", "MEDICAL", "OTHER", "UNKNOWN"}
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
    if missing:
        errors.append(f"Missing keys: {sorted(missing)}")

    if obj.get("incident_type") not in VALID_INCIDENT_TYPES:
        errors.append(f"Invalid incident_type: {obj.get('incident_type')!r}")

    loc = obj.get("location")
    if not isinstance(loc, dict):
        errors.append("location must be an object.")
    else:
        for lk in ("raw_text", "division", "district", "area"):
            if lk not in loc:
                errors.append(f"location missing key: {lk}")

    pa = obj.get("people_affected")
    if pa is not None and (isinstance(pa, bool) or not isinstance(pa, (int, float))):
        errors.append(f"people_affected must be number or null, got {type(pa).__name__}")

    if obj.get("urgency") not in VALID_URGENCY:
        errors.append(f"Invalid urgency: {obj.get('urgency')!r}")

    if not isinstance(obj.get("missing_information"), list):
        errors.append("missing_information must be an array.")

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


def main() -> None:
    parser = argparse.ArgumentParser(description="ResQNet AI Phase 1.3 Evaluator")
    parser.add_argument("--model", default=MODEL_ID)
    args = parser.parse_args()

    api_key = load_api_key()
    print(f"Checking model metadata for {args.model}...")
    try:
        meta = check_model_metadata(api_key, args.model)
        print(
            f"Model verified: {meta.get('name')} | "
            f"inputTokenLimit={meta.get('inputTokenLimit')} | "
            f"outputTokenLimit={meta.get('outputTokenLimit')}"
        )
    except Exception as exc:
        print(f"[FAILED] Model metadata check failed: {exc}")
        raise SystemExit(1)

    dataset_path = Path(__file__).resolve().parent / "dataset_phase1_3.json"
    scenarios = json.loads(dataset_path.read_text(encoding="utf-8"))
    print(f"Loaded {len(scenarios)} synthetic scenarios. Pacing={PACE_SECONDS}s/req.")

    results = []
    for idx, sc in enumerate(scenarios):
        if idx > 0:
            time.sleep(PACE_SECONDS)
        res = call_with_retry(api_key, args.model, sc["input"])
        record = {
            "id": sc["id"],
            "group": sc["group"],
            "language": sc["language"],
            "input": sc["input"],
            "expected": sc["expected"],
            "ok": res["ok"],
            "elapsed": round(res["elapsed"], 3),
            "attempts": res["attempts"],
            "error_codes": res["error_codes"],
        }

        if res["ok"]:
            resp = res["data"]
            usage = resp.get("usageMetadata", {})
            candidates = resp.get("candidates", [])
            raw_text = (
                candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                if candidates
                else ""
            )
            record["prompt_tokens"] = usage.get("promptTokenCount")
            record["output_tokens"] = usage.get("candidatesTokenCount")
            record["total_tokens"] = usage.get("totalTokenCount")
            try:
                parsed = json.loads(raw_text)
                schema_errs = validate_schema(parsed)
                record["json_valid"] = len(schema_errs) == 0
                record["schema_errors"] = schema_errs
                record["output"] = parsed
                record["type_match"] = parsed.get("incident_type") == sc["expected"]["incident_type"]
                record["count_match"] = parsed.get("people_affected") == sc["expected"]["people_affected"]
            except json.JSONDecodeError as exc:
                record["json_valid"] = False
                record["schema_errors"] = [f"JSONDecodeError: {exc}"]
                record["raw_text"] = raw_text[:300]
                record["type_match"] = False
                record["count_match"] = False
        else:
            record["json_valid"] = False
            record["error"] = res.get("error")
            record["type_match"] = False
            record["count_match"] = False

        results.append(record)
        status_str = "PASS" if record.get("json_valid") else "FAIL"
        out_type = record.get("output", {}).get("incident_type", "ERR")
        out_cnt = record.get("output", {}).get("people_affected", "ERR")
        print(
            f"[{idx+1}/{len(scenarios)}] {sc['id']} ({sc['language']}): {status_str} | "
            f"{record['elapsed']}s | type={out_type} (exp {sc['expected']['incident_type']}) | "
            f"cnt={out_cnt} (exp {sc['expected']['people_affected']})"
        )

    out_path = Path(__file__).resolve().parent / "results_phase1_3.json"
    out_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")

    ok_recs = [r for r in results if r["ok"]]
    valid_recs = [r for r in results if r.get("json_valid")]
    latencies = [r["elapsed"] for r in ok_recs]
    totals = [r["total_tokens"] for r in ok_recs if r.get("total_tokens") is not None]

    print("\n=== PHASE 1.3 SUMMARY ===")
    print(f"Total scenarios: {len(results)} | API OK: {len(ok_recs)} | Failed: {len(results)-len(ok_recs)}")
    print(f"JSON valid: {len(valid_recs)}/{len(results)} ({100*len(valid_recs)/len(results):.1f}%)")
    if latencies:
        print(
            f"Latency (s): avg={statistics.mean(latencies):.2f}, "
            f"median={statistics.median(latencies):.2f}, max={max(latencies):.2f}"
        )
    if totals:
        print(f"Tokens: total={sum(totals)}, avg/req={statistics.mean(totals):.1f}")
    print(f"Incident type exact match: {sum(1 for r in results if r.get('type_match'))}/{len(results)}")
    print(f"People affected exact match: {sum(1 for r in results if r.get('count_match'))}/{len(results)}")
    print(f"Saved full results to {out_path}")


if __name__ == "__main__":
    main()
