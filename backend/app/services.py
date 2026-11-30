"""Lightweight supervised text classifier for Tongmyong campus issue triage.

Training combines a small, hand-labelled starter set with anonymised,
English paraphrases of public Tongmyong University dormitory repair posts.
The public-board examples are a small seed dataset, not a representative
campus-wide sample. Predictions must be reviewed by campus staff.
"""
import csv
import re
from collections import Counter, defaultdict
from math import exp, log
from pathlib import Path

STARTER_TRAINING_EXAMPLES = [
    ("Electrical", "broken classroom light lamp bulb not turning on"),
    ("Electrical", "power socket outlet is damaged"),
    ("Electrical", "exposed wire sparks electric shock circuit breaker"),
    ("Electrical", "electricity power outage in computer lab"),
    ("Electrical", "projector cable and electrical connection problem"),
    ("Plumbing", "water leaking from pipe ceiling faucet sink"),
    ("Plumbing", "toilet is blocked drain is clogged"),
    ("Plumbing", "bathroom tap has no water"),
    ("Plumbing", "overflowing water pipe burst"),
    ("Cleaning", "trash bin garbage waste is full"),
    ("Cleaning", "dirty classroom floor needs cleaning"),
    ("Cleaning", "food spill on cafeteria floor"),
    ("Cleaning", "bathroom is dirty and smells bad"),
    ("Safety", "broken glass sharp object on floor"),
    ("Safety", "smoke fire burning smell emergency hazard"),
    ("Safety", "loose handrail dangerous stairs"),
    ("Safety", "exposed dangerous object may injure students"),
    ("Facility", "broken desk chair door window ceiling"),
    ("Facility", "damaged classroom furniture and projector"),
    ("Facility", "elevator lift is not working"),
    ("Facility", "roof is damaged and water dripping"),
    ("Other", "lost property student card found item"),
    ("Other", "question about campus service or administration"),
    ("HVAC", "air conditioner is not working classroom hot"),
    ("HVAC", "heating radiator boiler cold freezing winter heat"),
    ("HVAC", "ventilation fan exhaust stuffy humid no fresh air"),
    ("HVAC", "aircon air conditioning unit compressor noisy cooling"),
    ("HVAC", "heater thermostat temperature too hot too cold"),
    ("HVAC", "air vent duct filter blowing hot air conditioner remote"),
    ("IT", "internet wifi connection is unavailable"),
    ("IT", "computer pc laptop software won't boot"),
    ("IT", "network lan ethernet port internet cable router"),
    ("IT", "printer scanner offline cannot print toner"),
    ("IT", "monitor screen keyboard mouse computer lab"),
    ("IT", "wireless network wi fi login server account down"),
]

DATASET_PATH = Path(__file__).resolve().parents[1] / "data" / "tongmyong_sample_issues.csv"

def load_tongmyong_training_examples() -> list[tuple[str, str]]:
    """Load public Tongmyong dormitory examples; ignore synthetic evaluation rows."""
    examples = []
    with DATASET_PATH.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            if row.get("source_type") in {"public_page_paraphrase", "public_board_paraphrase"}:
                label = row.get("category", "").strip()
                text = " ".join((row.get("title", ""), row.get("description", ""))).strip()
                if label and text:
                    examples.append((label, text))
    return examples

# The live classifier now actually trains on the Tongmyong-labelled public-board
# examples as well as the starter examples. Synthetic evaluation rows are excluded.
TRAINING_EXAMPLES = STARTER_TRAINING_EXAMPLES + load_tongmyong_training_examples()

# Filler words carry no category information but bias Naive Bayes toward classes
# whose few examples happen to use them (e.g. "does not turn on" in AC reports).
STOPWORDS = frozenset(
    "a an the is are was were be been am it its this that these those there here of in on at to "
    "for from by with and or but as do does did not no so very when while after before near "
    "has have had needs need needed please some any".split()
)

def _tokens(text: str) -> list[str]:
    return [w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in STOPWORDS]

class NaiveBayesIssueClassifier:
    """Multinomial Naive Bayes text classifier trained from labelled examples."""
    def __init__(self, training_examples=None):
        self.training_examples = training_examples if training_examples is not None else TRAINING_EXAMPLES
        self.class_docs = Counter()
        self.word_counts = defaultdict(Counter)
        self.vocabulary = set()
        for label, sample in self.training_examples:
            words = _tokens(sample)
            self.class_docs[label] += 1
            self.word_counts[label].update(words)
            self.vocabulary.update(words)
        self.total_docs = sum(self.class_docs.values())
        self.total_words = {c: sum(counts.values()) for c, counts in self.word_counts.items()}

    def predict(self, text: str) -> tuple[str, float]:
        words = _tokens(text)
        if not words or not self.total_docs:
            return "Other", 0.0
        scores = {}
        vocab_size = max(len(self.vocabulary), 1)
        for label, docs in self.class_docs.items():
            score = log(docs / self.total_docs)
            denom = self.total_words[label] + vocab_size
            for word in words:
                score += log((self.word_counts[label][word] + 1) / denom)
            scores[label] = score
        peak = max(scores.values())
        exp_scores = {k: exp(v - peak) for k, v in scores.items()}
        total = sum(exp_scores.values())
        label = max(scores, key=scores.get)
        return label, exp_scores[label] / total

    def predict_proba(self, text: str) -> dict[str, float]:
        """Return a normalised probability for every known category."""
        words = _tokens(text)
        if not words or not self.total_docs:
            return {}
        scores = {}
        vocab_size = max(len(self.vocabulary), 1)
        for label, docs in self.class_docs.items():
            score = log(docs / self.total_docs)
            denom = self.total_words[label] + vocab_size
            for word in words:
                score += log((self.word_counts[label][word] + 1) / denom)
            scores[label] = score
        peak = max(scores.values())
        exp_scores = {k: exp(v - peak) for k, v in scores.items()}
        total = sum(exp_scores.values())
        return {k: v / total for k, v in exp_scores.items()}

_classifier = NaiveBayesIssueClassifier()

def classify_issue(title: str, description: str) -> tuple[str, float]:
    return _classifier.predict(f"{title} {description}")

SAFETY_EMERGENCY_REASONS = {
    "Possible fire, smoke, gas or explosion",
    "Fire protection or emergency equipment unavailable",
    "Possible natural disaster damage",
    "Possible chemical or hazardous material",
}

def suggest_category(title: str, description: str) -> str:
    # Route confirmed fire/smoke/gas emergency signals to Campus Safety even
    # when the Naive Bayes model is distracted by a location such as "electrical room".
    risk_score, _, risk_reasons = assess_safety_risk(title, description)
    if risk_score >= 5 and SAFETY_EMERGENCY_REASONS.intersection(risk_reasons):
        return "Safety"

    category, confidence = classify_issue(title, description)
    return category if confidence >= 0.30 else "Other"

def suggest_priority(title: str, description: str) -> str:
    text = f"{title} {description}".lower()
    # Safety triage overrides routine maintenance priority when an immediate
    # hazard is detected (for example, water leaking near a light fixture).
    risk_score, _, _ = assess_safety_risk(title, description)
    if risk_score >= 5:
        return "High"
    if any(word in text for word in ("fire", "smoke", "sparking", "exposed wire", "electric shock", "gas leak", "broken glass", "injury", "dangerous", "emergency")):
        return "High"
    if any(word in text for word in ("leak", "broken", "not working", "blocked", "overflow", "damaged", "clogged", "outage")):
        return "Medium"
    return "Low"

def _is_negated_hazard(text: str, match_start: int) -> bool:
    """Avoid triggering a hazard rule when its matched phrase is explicitly negated."""
    preceding_text = text[max(0, match_start - 32):match_start]
    direct_negation = re.search(
        r"\b(?:no|not|never|without|free of|isn't|aren't|wasn't|weren't)\s+(?:any\s+)?$",
        preceding_text,
    )
    coordinated_negation = re.search(
        r"\bno\s+(?:fire|smoke|gas|water)(?:\s*,\s*(?:fire|smoke|gas|water))*\s+or\s+$|\bno\s+(?:fire|smoke|gas|water)\s+or\s+$",
        preceding_text,
    )
    return direct_negation is not None or coordinated_negation is not None


def assess_safety_risk(title: str, description: str) -> tuple[int, str, list[str]]:
    """Keyword triage aid only; not a validated safety prediction model."""
    text = f"{title} {description}".lower()
    rules = [
        (r"\b(fire(?! (?:exit|extinguisher|alarm|inspection)\b)|flames|smoke|explosion|gas leak|gas is leaking|smell of gas|gas smell|rotten egg smell)\b",
         5, "Possible fire, smoke, gas or explosion"),
        (r"\b(?:"
         r"fire alarm (?:is )?(?:not working|broken|disabled|offline|out of service)|"
         r"smoke detector (?:is )?(?:not working|broken|disabled|offline|out of service)|"
         r"(?:fire )?extinguishers? (?:is |are )?(?:missing|empty|unavailable|not present|not available|out of service|not working|broken)|"
         r"(?:missing|empty|unavailable|not present|not available|out of service|not working|broken) (?:fire )?extinguishers?|"
         r"(?:sprinkler|sprinklers|sprinkler system|sprinkler systems) (?:is |are )?(?:not working|broken|disabled|offline|out of service)|"
         r"(?:emergency lighting|emergency lights) (?:is |are |has |have )?(?:not working|broken|out|offline|failed)"
         r")\b",
         5, "Fire protection or emergency equipment unavailable"),
        (r"\b(electric shock|electrocut(?:ed|ion)|sparking|sparks|exposed wire|live wire|bare wire|burning outlet)\b",
         5, "Possible electrical danger"),
        (r"\b(?:water|leak(?:ing)?|dripping|drip)\b.{0,100}\b(?:light|lamp|bulb|electrical fixture|wiring|outlet|socket|switch|electrical equipment)\b|\b(?:light|lamp|bulb|electrical fixture|wiring|outlet|socket|switch|electrical equipment)\b.{0,100}\b(?:water|leak(?:ing)?|dripping|drip)\b",
         5, "Water near an electrical fixture or equipment"),
        (r"\b(structural failure|building (?:is )?cracking|large crack in (?:the )?(?:wall|ceiling)|ceiling (?:is )?falling|ceiling collapse|wall collapse|about to collapse)\b",
         5, "Possible structural danger"),
        (r"\b(injured|injury|bleeding|unconscious|trapped|someone fell|person fell|electric shock victim)\b",
         5, "Possible injury or immediate danger"),
        (r"\b(broken glass|shattered glass|sharp object|slippery floor|flooding|water leak|water is flooding|water near (?:an? )?(?:electrical|power) (?:socket|outlet|equipment)|water (?:is )?leaking near (?:a |an )?(?:electrical|power) (?:socket|outlet|equipment))\b",
         2, "Potential physical hazard"),
        (r"\b(?:blocked|obstructed) (?:fire |emergency )?exits?\b|"
         r"\b(?:fire |emergency )?exits? (?:are |is )?(?:blocked|obstructed)\b|"
         r"\b(?:exit|evacuation) routes? (?:are |is )?(?:blocked|obstructed)\b|"
         r"\b(?:fire )?escapes? (?:are |is )?(?:blocked|obstructed)\b|"
         r"\b(?:emergency )?egress (?:is |are )?(?:blocked|obstructed)\b",
         5, "Blocked emergency exit or evacuation route"),
        (r"\b(loose handrail|loose railing|broken handrail|missing handrail)\b",
         2, "Potential fall hazard"),
        # Natural hazards
        (r"\b(earthquake|aftershock|landslide|mudslide|rockfall|rock fall|sinkhole|typhoon|tornado|tsunami|flash flood|severe flooding|(?:building|room|basement|campus|road) (?:is |was )?(?:flooded|under water|underwater)|wildfire|forest fire)\b",
         5, "Possible natural disaster damage"),
        (r"\b(fallen tree|tree (?:has |had )?fallen|tree fell|fallen branch(?:es)?|storm damage|wind damage|roof (?:was |is )?(?:blown|torn) off|hail damage|lightning strike|struck by lightning)\b",
         3, "Storm or wind damage"),
        (r"\b(icy|black ice|ice on (?:the )?(?:stairs|steps|path|walkway|road|ramp)|snow on (?:the )?(?:stairs|steps|path|walkway|ramp)|icicles?)\b",
         2, "Slippery snow or ice"),
        # Man-made hazards
        (r"\b(chemical spill|chemical leak|spilled chemicals?|toxic (?:fumes|smell|spill|gas)|hazardous (?:material|materials|waste|chemical)|acid spill|gas cylinder (?:is )?(?:leaking|damaged))\b",
         5, "Possible chemical or hazardous material"),
        (r"\b(open manhole|open trench|open pit|unguarded (?:hole|pit|trench|edge)|uncovered manhole|scaffolding (?:is )?(?:loose|unsafe|collapsing|falling))\b",
         3, "Unguarded hole or construction hazard"),
        (r"\b(used needles?|discarded needles?|syringes?|sharps|biohazard|blood spill)\b",
         3, "Sharps or biohazard waste"),
        (r"\b(car crash|car accident|vehicle (?:crash|accident)|hit by a (?:car|vehicle)|collision in (?:the )?(?:car park|parking lot))\b",
         3, "Vehicle accident"),
        (r"\b(ceiling tiles? (?:is |are )?(?:hanging|loose|about to fall)|could fall on|might fall on|loose panel)\b",
         3, "Object that could fall"),
        (r"\b(black mou?ld|mou?ld (?:on|growing)|damp patch|damp walls?)\b",
         2, "Mould or damp"),
    ]
    score = 0
    reasons = []
    for pattern, points, reason in rules:
        matches = re.finditer(pattern, text)
        if any(not _is_negated_hazard(text, match.start()) for match in matches):
            score += points
            reasons.append(reason)
    score = min(score, 10)
    level = "High" if score >= 5 else "Moderate" if score >= 2 else "Low"
    return score, level, reasons


def suggest_department(category: str) -> str:
    return {
        "Electrical": "Electrical Maintenance", "Plumbing": "Plumbing Maintenance",
        "Cleaning": "Cleaning Services", "Safety": "Campus Safety",
        "Facility": "Facilities Maintenance", "HVAC": "HVAC Maintenance",
        "IT": "IT Infrastructure", "Other": "Campus Administration",
    }.get(category, "Campus Administration")


def routing_reason(category: str, source: str) -> str:
    """Plain-language explanation shown to staff and students."""
    origin = {
        "user": "chosen by the reporter",
        "safety_override": "emergency keywords (fire, smoke, gas, chemicals or a natural disaster) override the model",
        "text": "predicted from the written description",
        "image": "predicted from the photo",
        "image+text": "predicted from the photo and the description together",
        "low_confidence": "the models were not confident, so administration will triage it",
    }.get(source, source)
    return f"Routed to {suggest_department(category)}: category {category} {origin}."


CATEGORY_CONFIDENCE_THRESHOLD = 0.30
IMAGE_WEIGHT = 0.5


def choose_category(title: str, description: str, has_user_text: bool, image_analysis: dict | None) -> tuple[str, float, str, dict]:
    """Pick a category from text, photo or both (multimodal late fusion).

    Text probabilities come from the Naive Bayes model, photo probabilities from
    zero-shot CLIP. They are averaged (IMAGE_WEIGHT for the photo). The fire/smoke/gas
    safety override still wins. Returns (category, confidence, source, details).
    """
    details: dict = {}
    if has_user_text:
        risk_score, _, risk_reasons = assess_safety_risk(title, description)
        if risk_score >= 5 and SAFETY_EMERGENCY_REASONS.intersection(risk_reasons):
            return "Safety", 1.0, "safety_override", details
    text_probs = _classifier.predict_proba(f"{title} {description}") if has_user_text else {}
    image_probs = {}
    if image_analysis and not image_analysis.get("needs_more_info"):
        image_probs = dict(image_analysis.get("category_scores") or {})
        if not image_probs and image_analysis.get("category"):
            image_probs = {image_analysis["category"]: float(image_analysis.get("score") or 0.0)}
    if text_probs:
        details["text_category"] = max(text_probs, key=text_probs.get)
        details["text_confidence"] = round(text_probs[details["text_category"]], 4)
    if image_probs:
        details["image_category"] = max(image_probs, key=image_probs.get)
        details["image_confidence"] = round(image_probs[details["image_category"]], 4)

    if text_probs and image_probs:
        labels = set(text_probs) | set(image_probs)
        fused = {c: (1 - IMAGE_WEIGHT) * text_probs.get(c, 0.0) + IMAGE_WEIGHT * image_probs.get(c, 0.0) for c in labels}
        source = "image+text"
    elif image_probs:
        fused, source = image_probs, "image"
    elif text_probs:
        fused, source = text_probs, "text"
    else:
        return "Other", 0.0, "low_confidence", details
    category = max(fused, key=fused.get)
    confidence = fused[category]
    if confidence < CATEGORY_CONFIDENCE_THRESHOLD:
        return "Other", round(confidence, 4), "low_confidence", details
    return category, round(confidence, 4), source, details


def merge_image_hazard_risk(score: int, reasons: list[str], image_analysis: dict | None) -> tuple[int, str, list[str]]:
    """Add a photo hazard (if any) to the keyword risk score. Never lowers risk."""
    reasons = list(reasons)
    hazard = (image_analysis or {}).get("hazard")
    if hazard and hazard.get("risk_points"):
        score = min(10, score + int(hazard["risk_points"]))
        reasons.append(f"Photo may show {hazard['label'].lower()} (AI suggestion, staff must confirm)")
    for other in (image_analysis or {}).get("other_hazards") or []:
        # Listed for staff; only the most dangerous hazard adds points, so one photo cannot stack risk.
        reasons.append(f"Photo may also show {other['label'].lower()} (AI suggestion, staff must confirm)")
    level = "High" if score >= 5 else "Moderate" if score >= 2 else "Low"
    return score, level, reasons
