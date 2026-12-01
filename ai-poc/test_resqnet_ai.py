"""
ResQNet AI — Phase 1 Isolated Proof of Concept Runner
Tests local Ollama inference on Bangla, Banglish, English, and incomplete
emergency reports without touching production ResQNet code or Firebase.

Uses Python standard library only (zero external dependencies).
"""
import argparse
import json
import time
import urllib.error
import urllib.request

OLLAMA_URL = "http://localhost:11434/api/generate"

SYSTEM_PROMPT = """You are an emergency triage assistant for ResQNet (Bangladesh).
Analyze the emergency report and return ONLY valid JSON matching this schema:
{
  "language": "Bangla" | "Banglish" | "English" | "Mixed",
  "disasterType": "FLOOD" | "CYCLONE" | "FIRE" | "LANDSLIDE" | "BUILDING_COLLAPSE" | "MEDICAL" | "ACCIDENT" | "OTHER",
  "location": string | null,
  "peopleAffected": number | null,
  "peopleTrapped": boolean | null,
  "priorityRecommendation": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
  "missingInformation": string[],
  "explanation": string,
  "confidence": number
}

Strict rules:
- Never invent missing information. Use null for unknown fields or numbers.
- Distinguish reported facts from inferences in "explanation".
- Never reject a report, dispatch rescue teams, or claim rescue is completed.
- priorityRecommendation is advisory only for a human coordinator.
- Return ONLY raw JSON with no markdown fences or extra text."""

TEST_CASES = [
    ("Test A — Bangla", "আমাদের এলাকার একটি বাড়িতে আগুন লেগেছে। ভিতরে দুইজন মানুষ আটকে আছে।"),
    ("Test B — Banglish", "Amader building er 3rd floor e agun lagse, vitore 2 jon atka pore ase."),
    ("Test C — English", "A severe flood has affected 20 families. Several people need immediate evacuation."),
    ("Test D — Incomplete", "Amader elakay accident hoise. Help lagbe."),
]

REQUIRED_KEYS = {
    "language",
    "disasterType",
    "location",
    "peopleAffected",
    "peopleTrapped",
    "priorityRecommendation",
    "missingInformation",
    "explanation",
    "confidence",
}


def run_test(model: str, name: str, text: str) -> None:
    payload = json.dumps({
        "model": model,
        "system": SYSTEM_PROMPT,
        "prompt": text,
        "format": "json",
        "stream": False,
        "options": {"temperature": 0.1},
    }).encode("utf-8")

    req = urllib.request.Request(
        OLLAMA_URL,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    elapsed = time.perf_counter() - t0

    raw_response = data.get("response", "").strip()
    load_s = data.get("load_duration", 0) / 1e9
    total_s = data.get("total_duration", 0) / 1e9

    print(f"\n=== {name} ===")
    print(f"Wall time: {elapsed:.2f}s | Ollama load: {load_s:.2f}s | Ollama total: {total_s:.2f}s")
    try:
        parsed = json.loads(raw_response)
        missing_keys = REQUIRED_KEYS - set(parsed.keys())
        print(f"Valid JSON: YES | Missing schema keys: {sorted(missing_keys)}")
        print(json.dumps(parsed, ensure_ascii=False, indent=2))
    except json.JSONDecodeError as exc:
        print(f"Valid JSON: NO ({exc})")
        print(raw_response)


def main() -> None:
    parser = argparse.ArgumentParser(description="ResQNet AI Phase 1 Ollama PoC")
    parser.add_argument("--model", default="qwen3:0.6b", help="Ollama model tag")
    args = parser.parse_args()

    print(f"Testing Ollama model: {args.model} at {OLLAMA_URL}")
    for name, text in TEST_CASES:
        try:
            run_test(args.model, name, text)
        except urllib.error.URLError as exc:
            print(f"\n[ERROR] Cannot reach Ollama at {OLLAMA_URL}: {exc}")
            print("Ensure Ollama is installed and running (`ollama serve`).")
            return


if __name__ == "__main__":
    main()
