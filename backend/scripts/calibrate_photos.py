"""Calibrate the photo-analysis thresholds on real campus photos.

Usage, from backend/:

    HF_TOKEN=... python scripts/calibrate_photos.py path/to/photos

The folder holds the photos and a labels.csv with three columns:

    file,category,hazard
    ceiling_leak_library.jpg,Plumbing,water_pooling
    broken_socket_eng.jpg,Electrical,exposed_wiring
    blurry_hallway.jpg,Other,none

category is one of: Facility, Electrical, Plumbing, HVAC, IT, Cleaning, Safety, Other.
hazard is one of: exposed_wiring, water_pooling, structural_crack, broken_glass, none.

The script calls the same CLIP model as the app once per photo (two requests:
categories and hazards), caches the raw scores in scores.json in that folder,
and writes calibration_report.md there. Re-running reuses the cache, so
changing labels or thresholds costs no extra model calls. Nothing is written
to the database. Photos are sent to Hugging Face Inference, like in the app.
"""
import csv
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.calibration import MIN_COVERAGE, recommend, sweep_categories, sweep_hazards  # noqa: E402
from app.image_recognition import CANDIDATE_LABELS, HAZARDS, NO_HAZARD_PROMPT, _pairs  # noqa: E402

CATEGORIES = set(CANDIDATE_LABELS)
HAZARD_KEYS = set(HAZARDS) | {"none"}


def read_labels(folder: Path) -> list[dict]:
    with (folder / "labels.csv").open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    problems = []
    for i, r in enumerate(rows, start=2):
        r["hazard"] = (r.get("hazard") or "none").strip() or "none"
        if r.get("category") not in CATEGORIES:
            problems.append(f"line {i}: unknown category {r.get('category')!r}")
        if r["hazard"] not in HAZARD_KEYS:
            problems.append(f"line {i}: unknown hazard {r['hazard']!r}")
        if not (folder / r.get("file", "")).is_file():
            problems.append(f"line {i}: photo {r.get('file')!r} not found")
    if problems:
        sys.exit("labels.csv has problems:\n  " + "\n  ".join(problems))
    return rows


def score_photo(client, path: Path, model: str) -> dict:
    data = path.read_bytes()
    prompt_to_cat = {p: c for c, p in CANDIDATE_LABELS.items()}
    cats = client.zero_shot_image_classification(data, candidate_labels=list(CANDIDATE_LABELS.values()), hypothesis_template="This is {0}.", model=model)
    prompt_to_haz = {v[0]: k for k, v in HAZARDS.items()} | {NO_HAZARD_PROMPT: "none"}
    hazards = client.zero_shot_image_classification(data, candidate_labels=list(prompt_to_haz), hypothesis_template="This is {0}.", model=model)
    return {"category_scores": {prompt_to_cat[p]: s for p, s in _pairs(cats)},
            "hazard_scores": {prompt_to_haz[p]: s for p, s in _pairs(hazards)}}


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    folder = Path(sys.argv[1])
    labels = read_labels(folder)
    cache_path = folder / "scores.json"
    cache = json.loads(cache_path.read_text()) if cache_path.exists() else {}
    model = os.getenv("HF_IMAGE_MODEL", "openai/clip-vit-large-patch14")
    missing = [r["file"] for r in labels if r["file"] not in cache]
    if missing:
        token = os.getenv("HF_TOKEN")
        if not token:
            sys.exit(f"{len(missing)} photos have no cached scores; set HF_TOKEN to score them.")
        from huggingface_hub import InferenceClient
        client = InferenceClient(provider="auto", api_key=token, timeout=60)
        for n, name in enumerate(missing, 1):
            print(f"Scoring {n}/{len(missing)}: {name}")
            cache[name] = score_photo(client, folder / name, model)
            cache_path.write_text(json.dumps(cache, indent=1))
    records = [{"file": r["file"], "category": r["category"], "hazard": r["hazard"], **cache[r["file"]]} for r in labels]
    rec = recommend(records)
    c, h = rec["category"], rec["hazard"]

    lines = [
        "# Photo-analysis calibration", "",
        f"{rec['photos']} labelled photos, {rec['with_hazard']} with a visible hazard. Model: `{model}`.", "",
        "## Recommended settings", "",
        f"- `IMAGE_CATEGORY_MIN_SCORE={c['min_score']}` and `IMAGE_CATEGORY_MIN_MARGIN={c['min_margin']}`: "
        f"the app suggests a category for {c['answered']} of {rec['photos']} photos ({c['coverage']:.0%}) "
        f"and {c['correct']} of those are right ({c['accuracy']:.0%}). The rest ask for a description.",
        f"- `IMAGE_HAZARD_MIN_SCORE={h['threshold']}`: hazard precision {h['precision']:.0%}, recall {h['recall']:.0%} "
        f"({h['tp']} found, {h['fp']} false alarms, {h['fn']} missed).", "",
        f"Category settings are the most accurate ones that still answer for at least {MIN_COVERAGE:.0%} of photos.",
        "Set them as environment variables on the Render API service. With few photos these figures are rough; "
        "report them with the photo count.", "",
        "## Category thresholds (selection)", "", "| Min score | Min margin | Answers | Correct of answered |", "| --- | --- | --- | --- |",
    ]
    for row in sorted(sweep_categories(records), key=lambda r: (-r["accuracy"], -r["coverage"]))[:12]:
        lines.append(f"| {row['min_score']} | {row['min_margin']} | {row['coverage']:.0%} | {row['accuracy']:.0%} |")
    lines += ["", "## Hazard threshold", "", "| Threshold | Precision | Recall | F1 |", "| --- | --- | --- | --- |"]
    for row in sweep_hazards(records):
        lines.append(f"| {row['threshold']} | {row['precision']:.0%} | {row['recall']:.0%} | {row['f1']:.2f} |")
    (folder / "calibration_report.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines[:9]))
    print(f"\nFull report: {folder / 'calibration_report.md'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
