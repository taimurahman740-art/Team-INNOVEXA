"""Machine-learning priority prediction (feature 5): Random Forest baseline.

Training data: the 44 labelled rows in data/tongmyong_sample_issues.csv
(14 paraphrased public Tongmyong board posts, 30 synthetic rows written by the
team). This is a small, mostly synthetic set, so the model is a documented
baseline, not a validated predictor. See app/evaluate_priority.py.

Features used:
  * category (one-hot)
  * safety risk score 0-10 (keyword triage, plus any photo hazard)
  * affected-area traffic 0-2, derived from location words (rule-based)
  * service-disruption cue in the text (e.g. "not working", "no water")
  * historical resolution time of similar reports (app/history.py), used once
    the database holds enough resolved reports; left out while it does not
Training also includes real reports whose priority staff confirmed (human
labels), when the model is retrained at startup or by an administrator.

Safety floor: a report with risk score >= 5 is always High, whatever the model says.
"""
import csv
import math
import re
from pathlib import Path

from .history import load_resolution_table, lookup
from .services import assess_safety_risk

CATEGORIES = ["Facility", "Electrical", "Plumbing", "HVAC", "IT", "Cleaning", "Safety", "Other"]
PRIORITIES = ["Low", "Medium", "High"]
DATASET_PATH = Path(__file__).resolve().parents[1] / "data" / "tongmyong_sample_issues.csv"

HIGH_TRAFFIC = re.compile(r"\b(entrance|exit|lobby|hallway|corridor|stair|stairwell|cafeteria|canteen|elevator|lift|bus stop|main building|library|lecture hall|auditorium|gym)\b")
MEDIUM_TRAFFIC = re.compile(r"\b(classroom|lecture|laboratory|lab|study|lounge|common area|restroom|washroom|bathroom|toilet|kitchen|student center)\b")
DISRUPTION = re.compile(r"\b(not working|not turning on|does not turn on|doesn't work|broken|blocked|clogged|outage|no water|no power|no internet|unavailable|cannot|can't|leak(?:ing)?|overflow(?:ing)?|offline)\b")
FEATURE_NAMES = [f"category={c}" for c in CATEGORIES] + ["risk_score", "area_traffic", "service_disrupted"]


def area_traffic(location: str) -> int:
    """0 = low (rooms, offices), 1 = medium (classrooms, labs, restrooms), 2 = high (entrances, corridors, cafeterias)."""
    text = (location or "").lower()
    if HIGH_TRAFFIC.search(text):
        return 2
    if MEDIUM_TRAFFIC.search(text):
        return 1
    return 0


def features(category: str, title: str, description: str, location: str, risk_score: int) -> list[float]:
    text = f"{title} {description}".lower()
    return [1.0 if category == c else 0.0 for c in CATEGORIES] + [
        float(risk_score), float(area_traffic(location)), 1.0 if DISRUPTION.search(text) else 0.0,
    ]


def load_training_rows() -> list[dict]:
    with DATASET_PATH.open(encoding="utf-8-sig", newline="") as file:
        rows = [r for r in csv.DictReader(file) if r.get("priority") in PRIORITIES and r.get("category") in CATEGORIES]
    for r in rows:
        r["risk_score"] = assess_safety_risk(r["title"], r["description"])[0]
    return rows


def training_matrix(rows: list[dict]):
    X = [features(r["category"], r["title"], r["description"], r["location"], r["risk_score"]) for r in rows]
    y = [r["priority"] for r in rows]
    return X, y


def new_model():
    from sklearn.ensemble import RandomForestClassifier
    # Shallow trees and balanced class weights: the dataset is tiny and Medium dominates.
    return RandomForestClassifier(n_estimators=200, max_depth=5, min_samples_leaf=2, class_weight="balanced", random_state=42)


DEFAULT_RESOLUTION_HOURS = 48.0


def load_confirmed_rows(db) -> list[dict]:
    """Real reports whose priority a staff member confirmed or corrected: human labels."""
    from .models import Issue
    rows = []
    for issue in db.query(Issue).filter(Issue.ai_analysis.isnot(None), Issue.is_hidden.is_(False)).order_by(Issue.id.desc()).limit(5000):
        confirmed = ((issue.ai_analysis or {}).get("priority") or {}).get("confirmed")
        if confirmed and confirmed.get("value") in PRIORITIES and issue.category in CATEGORIES:
            rows.append({"title": issue.title, "description": issue.description, "location": issue.location,
                         "category": issue.category, "building": issue.building, "priority": confirmed["value"],
                         "risk_score": issue.risk_score or 0})
    return rows


class PriorityModel:
    """Random Forest on the sample data plus staff-confirmed reports.

    The historical-resolution-time input is used only when the database holds
    enough resolved reports (history table not empty); otherwise it is left out,
    so the model is exactly the evaluated baseline.
    """

    def __init__(self, history_table: dict | None = None, confirmed_rows: list[dict] | None = None):
        self.model = None
        self.error = None
        self.history = history_table or {}
        self.use_history = bool(self.history)
        self.confirmed_rows = len(confirmed_rows or [])
        self.sample_rows = 0
        self.training_rows = 0
        try:
            samples = load_training_rows()
            self.sample_rows = len(samples)
            rows = samples + list(confirmed_rows or [])
            X = [self._vector(r["category"], r["title"], r["description"], r["location"], r["risk_score"], r.get("building")) for r in rows]
            y = [r["priority"] for r in rows]
            self.model = new_model().fit(X, y)
            self.training_rows = len(y)
        except Exception as exc:  # scikit-learn missing or data unreadable: fall back to rules
            self.error = f"{type(exc).__name__}: {exc}"

    def _history(self, category: str, building: str | None):
        hours, scope, count = lookup(self.history, category, building)
        return (hours if hours is not None else DEFAULT_RESOLUTION_HOURS), scope, count

    def _vector(self, category, title, description, location, risk_score, building=None) -> list[float]:
        x = features(category, title, description, location, risk_score)
        if self.use_history:
            x.append(math.log1p(self._history(category, building)[0]))
        return x

    @property
    def available(self) -> bool:
        return self.model is not None

    def summary(self) -> dict:
        return {"available": self.available, "sample_rows": self.sample_rows, "confirmed_rows": self.confirmed_rows,
                "training_rows": self.training_rows, "uses_resolution_history": self.use_history,
                "history_groups": len(self.history), "error": self.error}

    def predict(self, category: str, title: str, description: str, location: str, risk_score: int, building: str | None = None) -> dict:
        x = self._vector(category, title, description, location, risk_score, building)
        probs = {str(k): float(v) for k, v in zip(self.model.classes_, self.model.predict_proba([x])[0])}
        predicted = max(probs, key=probs.get)
        traffic = area_traffic(location)
        factors = [f"Category: {category}", f"Safety risk score: {risk_score} of 10", f"Area traffic: {['low', 'medium', 'high'][traffic]}"]
        if DISRUPTION.search(f"{title} {description}".lower()):
            factors.append("Text describes a service that is not working")
        if self.use_history:
            hours, scope, count = self._history(category, building)
            factors.append(f"Similar reports ({scope}) took about {round(hours)} h to resolve (median of {count})"
                           if count else "No resolution history for similar reports yet")
        return {
            "method": "random_forest",
            "predicted": predicted,
            "probabilities": {k: round(float(v), 3) for k, v in probs.items()},
            "factors": factors,
            "training_rows": self.training_rows,
            "confirmed_rows": self.confirmed_rows,
            "uses_resolution_history": self.use_history,
        }


_model = None


def get_model() -> PriorityModel:
    global _model
    if _model is None:
        _model = PriorityModel()
    return _model


def retrain(db) -> dict:
    """Rebuild from the sample data, staff-confirmed reports and resolution history (database reads only)."""
    global _model
    _model = PriorityModel(load_resolution_table(db), load_confirmed_rows(db))
    return _model.summary()


def predict_priority(category: str, title: str, description: str, location: str, risk_score: int, rule_priority: str, building: str | None = None) -> dict:
    """Model prediction plus the safety floor. Falls back to the rule priority if the model is unavailable."""
    model = get_model()
    if model.available:
        result = model.predict(category, title, description, location, risk_score, building)
    else:
        result = {"method": "rules", "predicted": rule_priority, "factors": ["Model unavailable; keyword rules used"], "error": model.error}
    result["rule_priority"] = rule_priority
    result["safety_floor_applied"] = risk_score >= 5 and result["predicted"] != "High"
    result["final"] = "High" if risk_score >= 5 else result["predicted"]
    return result
