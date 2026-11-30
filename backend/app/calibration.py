"""Calibrate the photo-analysis thresholds on real, labelled campus photos.

Used by scripts/calibrate_photos.py. Each record holds the true labels and the
raw zero-shot scores the model gave:
  {"file", "category", "hazard" ("none" or a hazard key),
   "category_scores": {category: score}, "hazard_scores": {hazard key or "none": score}}

The app decides like this (app/image_recognition.py):
  * category is "unclear" (asks for a description) when the best score is below
    IMAGE_CATEGORY_MIN_SCORE, the gap to the runner-up is below
    IMAGE_CATEGORY_MIN_MARGIN, or the best category is Other;
  * a hazard is reported when the top hazard prompt is a hazard (not "none")
    with a score at or above IMAGE_HAZARD_MIN_SCORE.
This module replays those rules over a grid of thresholds and reports how
often the app would answer, and how often that answer would be right.
"""
from itertools import product

CATEGORY_MIN_SCORES = [round(0.20 + 0.05 * i, 2) for i in range(9)]   # 0.20 .. 0.60
CATEGORY_MIN_MARGINS = [round(0.00 + 0.05 * i, 2) for i in range(7)]  # 0.00 .. 0.30
HAZARD_MIN_SCORES = [round(0.30 + 0.05 * i, 2) for i in range(11)]    # 0.30 .. 0.80
MIN_COVERAGE = 0.6  # the app should answer for at least 60% of clear photos


def category_decision(scores: dict, min_score: float, min_margin: float) -> str | None:
    """The category the app would suggest, or None when it would ask for a description."""
    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    best, best_score = ranked[0]
    margin = best_score - (ranked[1][1] if len(ranked) > 1 else 0.0)
    if best_score < min_score or margin < min_margin or best == "Other":
        return None
    return best


def hazard_decision(scores: dict, min_score: float) -> str:
    key, score = max(scores.items(), key=lambda kv: kv[1])
    return key if key != "none" and score >= min_score else "none"


def sweep_categories(records: list[dict]) -> list[dict]:
    rows = []
    for min_score, min_margin in product(CATEGORY_MIN_SCORES, CATEGORY_MIN_MARGINS):
        answered = correct = 0
        for r in records:
            guess = category_decision(r["category_scores"], min_score, min_margin)
            if guess is not None:
                answered += 1
                correct += guess == r["category"]
        n = len(records)
        rows.append({"min_score": min_score, "min_margin": min_margin, "coverage": answered / n if n else 0.0,
                     "accuracy": correct / answered if answered else 0.0, "answered": answered, "correct": correct})
    return rows


def sweep_hazards(records: list[dict]) -> list[dict]:
    rows = []
    for threshold in HAZARD_MIN_SCORES:
        tp = fp = fn = 0
        for r in records:
            guess = hazard_decision(r["hazard_scores"], threshold)
            truth = r.get("hazard") or "none"
            if guess != "none" and guess == truth:
                tp += 1
            else:
                fp += guess != "none"
                fn += truth != "none"
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        rows.append({"threshold": threshold, "precision": precision, "recall": recall, "f1": f1, "tp": tp, "fp": fp, "fn": fn})
    return rows


def recommend(records: list[dict]) -> dict:
    """Most accurate category settings that still answer for MIN_COVERAGE of photos (ties: the stricter settings);
    hazard threshold with the best F1 (ties: the lower threshold, which misses fewer hazards)."""
    cats = sweep_categories(records)
    eligible = [c for c in cats if c["coverage"] >= MIN_COVERAGE] or cats
    # Ties (common with few photos) go to the stricter settings, which ask for a description more readily.
    best_cat = max(eligible, key=lambda c: (c["accuracy"], c["coverage"], c["min_score"], c["min_margin"]))
    hazards = sweep_hazards(records)
    best_haz = max(hazards, key=lambda h: (h["f1"], h["recall"], -h["threshold"]))
    return {"category": best_cat, "hazard": best_haz, "photos": len(records),
            "with_hazard": sum((r.get("hazard") or "none") != "none" for r in records)}
