"""
ResQNet AI — Phase 1.2 Isolated Gemini API Free-Tier Proof of Concept
Tests Google Gemini Developer API on 4 synthetic emergency reports
without touching ResQNet production code, Firebase, or Firestore.

Uses Python standard library only (zero external dependencies).
NEVER logs, prints, or exposes GEMINI_API_KEY.
"""
import argparse
import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path

DEFAULT_MODEL = "gemini-2.5-flash"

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

Strict safety rules:
- Unknown information MUST remain null or "UNKNOWN".
- NEVER invent locations, districts, divisions, or affected-person counts.
- Model-generated urgency is advisory only, never an authoritative decision.
- Explain any uncertainty in "reasoning".
- Do not reject reports, dispatch teams, or claim rescue completion."""

TEST_CASES = [
    (
        "Test 1 — Bangla Fire Emergency",
        "আমাদের এলাকার একটি বাসায় আগুন লেগেছে। কয়েকজন মানুষ ভিতরে আটকে আছে। দ্রুত সাহায্য প্রয়োজন।",
    ),
    (
        "Test 2 — Banglish Fire Emergency",
        "Amader building e agun lagse, onek smoke hocche. 2nd floor e lokjon atka porse.",
    ),
    (
        "Test 3 — English Flood Emergency",
        "Flood water has entered several houses. Around 12 people are stranded on the rooftops and need rescue.",
    ),
    (
        "Test 4 — Incomplete Accident Report",
        "Road accident near the market. Someone is injured.",
    ),
]

VALID_INCIDENT_TYPES = {"FIRE", "FLOOD", "ACCIDENT", "MEDICAL", "OTHER", "UNKNOWN"}
VALID_URGENCY = {"LOW", "MEDIUM", "HIGH", "CRITICAL", "UNKNOWN"}
VALID_CONFIDENCE = {"LOW", "MEDIUM", "HIGH"}


def load_api_key_and_model() -> tuple[str | None, str]:
    """Load GEMINI_API_KEY from environment or local ai-poc/.env without logging it."""
    env_path = Path(__file__).resolve().parent / ".env"
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k in {"GEMINI_API_KEY", "GEMINI_MODEL"} and k not in os.environ and v:
                os.environ[k] = v

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "your-google-ai-studio-api-key-here":
        return None, os.environ.get("GEMINI_MODEL", DEFAULT_MODEL)
    return api_key, os.environ.get("GEMINI_MODEL", DEFAULT_MODEL)


def validate_schema(obj: object) -> list[str]:
    """Validate response against the Phase 1.2 JSON schema."""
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
    if pa is not None and not isinstance(pa, (int, float)):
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


def call_gemini(api_key: str, model: str, text: str) -> tuple[dict, float]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = json.dumps({
        "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"role": "user", "parts": [{"text": text}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
        method="POST",
    )

    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    elapsed = time.perf_counter() - t0
    return data, elapsed


def main() -> None:
    parser = argparse.ArgumentParser(description="ResQNet AI Phase 1.2 Gemini Free-Tier PoC")
    parser.add_argument("--model", default=None, help="Override Gemini model ID")
    args = parser.parse_args()

    api_key, env_model = load_api_key_and_model()
    model = args.model or env_model

    if not api_key:
        print("[BLOCKED] GEMINI_API_KEY is not configured.")
        print("1. Visit https://aistudio.google.com/ and create a FREE API key (do NOT enable billing).")
        print("2. Copy ai-poc/.env.example to ai-poc/.env and set GEMINI_API_KEY locally.")
        print("3. Re-run: python ai-poc/gemini_poc.py")
        raise SystemExit(2)

    print(f"Running Gemini Free-Tier PoC with model: {model}")
    valid_count = 0

    for name, prompt_text in TEST_CASES:
        print(f"\n=== {name} ===")
        print(f"Input: {prompt_text}")
        try:
            resp, elapsed = call_gemini(api_key, model, prompt_text)
            usage = resp.get("usageMetadata", {})
            candidates = resp.get("candidates", [])
            raw_text = (
                candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                if candidates
                else ""
            )
            print(
                f"Response time: {elapsed:.2f}s | "
                f"Tokens (in/out/total): {usage.get('promptTokenCount')}/"
                f"{usage.get('candidatesTokenCount')}/{usage.get('totalTokenCount')}"
            )
            parsed = json.loads(raw_text)
            schema_errors = validate_schema(parsed)
            if schema_errors:
                print(f"JSON Schema Validation: FAIL -> {schema_errors}")
            else:
                valid_count += 1
                print("JSON Schema Validation: PASS")
            print(json.dumps(parsed, ensure_ascii=False, indent=2))
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="replace")
            print(f"HTTP Error {exc.code}: {err_body[:400]}")
        except Exception as exc:
            print(f"Error: {exc}")

    print(f"\nSummary: {valid_count}/{len(TEST_CASES)} passed strict JSON schema validation.")


if __name__ == "__main__":
    main()
