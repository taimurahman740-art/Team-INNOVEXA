"""Measure the photo analysis on your own labelled campus photos.

Usage (from backend/):  HF_TOKEN=... python scripts/evaluate_photos.py path/to/folder

The folder holds the photos and a labels.csv with columns file,category,hazard
(hazard is a key such as fire_smoke or exposed_wiring, or none). Writes
photo_evaluation.md in the folder. Nothing is written to the database.
"""
import csv
import mimetypes
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.image_recognition import analyse_photo  # noqa: E402


def main(folder: str) -> None:
    token = os.getenv("HF_TOKEN")
    if not token:
        sys.exit("Set HF_TOKEN first.")
    root = Path(folder)
    rows = list(csv.DictReader(open(root / "labels.csv", newline="", encoding="utf-8")))
    lines, answered, correct, haz_tp, haz_fp, haz_fn = [], 0, 0, 0, 0, 0
    for row in rows:
        path = root / row["file"]
        mime = mimetypes.guess_type(path.name)[0] or "image/jpeg"
        try:
            result = analyse_photo(path.read_bytes(), token, mime)
        except Exception as exc:
            lines.append(f"| {row['file']} | {row['category']} | error: {type(exc).__name__} | | |")
            continue
        got = "unclear" if result["needs_more_info"] else result["category"]
        hazard = (result.get("hazard") or {}).get("key", "none")
        want_hazard = (row.get("hazard") or "none").strip() or "none"
        if got != "unclear":
            answered += 1
            correct += got == row["category"]
        haz_tp += hazard != "none" and hazard == want_hazard
        haz_fp += hazard != "none" and hazard != want_hazard
        haz_fn += want_hazard != "none" and hazard != want_hazard
        lines.append(f"| {row['file']} | {row['category']} / {want_hazard} | {got} / {hazard} | {result['match_strength']} | {result['model']} |")
    total = len(rows)
    report = [
        f"# Photo evaluation ({total} photos)",
        "",
        f"- Answered (not unclear): {answered} of {total}",
        f"- Category correct when answered: {correct} of {answered}",
        f"- Hazards found correctly: {haz_tp}; false alarms: {haz_fp}; missed: {haz_fn}",
        "",
        "With this few photos these are rough estimates, not a measured accuracy.",
        "",
        "| Photo | Expected (category / hazard) | Model | Match | Model used |",
        "|---|---|---|---|---|",
        *lines,
    ]
    (root / "photo_evaluation.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    print("\n".join(report[:6]))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
