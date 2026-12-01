"""Hosted zero-shot image analysis for campus facility reports.

Default method (IMAGE_ANALYSIS_BACKEND=vision): a vision-language model. Google
Gemini (free tier, GEMINI_API_KEY) is tried first, then Hugging Face Inference
Providers (Gemma 4 or Qwen3-VL, HF_TOKEN). The model
is used *zero-shot*: it has not been trained or fine-tuned on campus photos. It is
given the fixed list of maintenance categories and hazards and must answer in
JSON with one category, a match level (strong / possible / unclear) and at most
one visible hazard.

Alternative method (IMAGE_ANALYSIS_BACKEND=clip): CLIP zero-shot similarity
(openai/clip-vit-large-patch14). Kept for reference; Hugging Face no longer hosts
CLIP on any inference provider, so it only works with a self-hosted endpoint.

Every result is a suggestion for human review. When the model is unsure the
response says so (needs_more_info) instead of inventing a report.
"""
import base64
import json
import os
import re

from huggingface_hub import InferenceClient

from .services import suggest_department

CANDIDATE_LABELS = {
    "Facility": "a photo of damaged campus facilities such as broken furniture, doors, windows, ceilings, walls or elevators",
    "Electrical": "a photo of electrical problems such as damaged sockets, exposed wires, broken lights or electrical panels",
    "Plumbing": "a photo of plumbing problems such as leaking pipes, water dripping, broken taps, clogged sinks or toilets",
    "HVAC": "a photo of an air conditioner, heater, radiator, ventilation fan or air vent",
    "IT": "a photo of computers, monitors, printers, projectors, network cables or wifi routers",
    "Cleaning": "a photo of campus cleanliness problems such as overflowing trash, litter, dirty floors or spills",
    "Safety": "a photo of a safety hazard such as fire, smoke, flooding, storm damage, fallen trees, broken glass, blocked emergency exits, damaged handrails or dangerous obstacles",
    "Other": "a photo of something unrelated to campus maintenance, such as a person, a pet, food or a landscape",
}

# key -> (prompt, human label, risk points added to the safety score, default category)
# Natural and man-made hazards a campus can face. Severity is a triage suggestion,
# confirmed by staff on site. EMERGENCY_HAZARDS also tell the reporter to call for help.
HAZARDS = {
    # Natural hazards
    "fire_smoke": ("a photo of fire, flames or thick smoke inside or around a building, including wildfire", "Fire or smoke", 5, "Safety"),
    "flooding": ("a photo of flooding, with deep or widespread water covering ground, roads, buildings or rooms", "Flooding", 5, "Safety"),
    "earthquake_damage": ("a photo of earthquake damage such as rubble, toppled walls, fallen shelves or a badly damaged building", "Earthquake damage", 5, "Safety"),
    "landslide": ("a photo of a landslide, mudslide, rockfall or sinkhole near buildings, paths or roads", "Landslide, rockfall or sinkhole", 5, "Safety"),
    "storm_damage": ("a photo of storm or wind damage such as fallen trees or branches, torn roofs or scattered debris", "Storm or wind damage", 3, "Safety"),
    "snow_ice": ("a photo of snow or ice on walkways, stairs, ramps or roofs, or large icicles", "Snow or ice", 2, "Safety"),
    # Man-made hazards
    "gas_chemical": ("a photo of a gas or chemical hazard such as a leaking gas cylinder, spilled chemicals or hazardous material containers", "Gas or chemical hazard", 5, "Safety"),
    "exposed_wiring": ("a photo of exposed or bare electrical wires hanging out of a wall, ceiling or socket", "Exposed electrical wiring", 5, "Electrical"),
    "electrical_burn": ("a photo of sparks, scorch marks, melted plastic or burn damage on sockets, switches, panels or cables", "Sparking or burnt electrical equipment", 5, "Electrical"),
    "water_electrical": ("a photo of water leaking onto lights, sockets, switches or electrical equipment", "Water near electrical equipment", 5, "Electrical"),
    "collapse": ("a photo of a collapsed or partly fallen ceiling, wall, floor or fallen ceiling panels", "Collapsed ceiling, wall or floor", 5, "Facility"),
    "blocked_exit": ("a photo of a blocked or locked emergency exit, fire door or evacuation route", "Blocked emergency exit", 5, "Safety"),
    "fire_equipment": ("a photo of a missing, damaged or blocked fire extinguisher, fire alarm, hose or sprinkler", "Fire safety equipment missing or damaged", 5, "Safety"),
    "structural_crack": ("a photo of a large crack running through a concrete wall, ceiling or floor", "Structural crack", 3, "Facility"),
    "falling_object": ("a photo of something that could fall from height such as hanging ceiling tiles, loose panels or unsecured shelves", "Object that could fall", 3, "Facility"),
    "construction_hazard": ("a photo of unguarded construction work, an open trench, pit or manhole, or unsafe scaffolding", "Unguarded hole or construction hazard", 3, "Safety"),
    "sharps_biohazard": ("a photo of discarded needles, syringes, blood or other biohazard waste", "Needles or biohazard waste", 3, "Cleaning"),
    "vehicle_accident": ("a photo of a vehicle crash or a damaged vehicle on a campus road or car park", "Vehicle accident", 3, "Safety"),
    "water_pooling": ("a photo of a puddle of standing water pooling on an indoor floor", "Water pooling on the floor", 2, "Plumbing"),
    "broken_glass": ("a photo of a broken or shattered glass window, door or glass pieces on the floor", "Broken glass", 2, "Safety"),
    "fall_hazard": ("a photo of a trip or fall hazard such as damaged stairs, loose handrails, holes or badly uneven floor", "Trip or fall hazard", 2, "Safety"),
    "mould": ("a photo of mould or damp growth on walls, ceilings or windows", "Mould or damp", 2, "Facility"),
}
NATURAL_HAZARDS = {"fire_smoke", "flooding", "earthquake_damage", "landslide", "storm_damage", "snow_ice"}
EMERGENCY_HAZARDS = {"fire_smoke", "flooding", "earthquake_damage", "landslide", "gas_chemical", "collapse"}
HAZARD_SEVERITY = {key: ("High" if points >= 5 else "Medium") for key, (_p, _l, points, _c) in HAZARDS.items()}


def hazard_info(key: str, score: float) -> dict:
    _, label, points, _ = HAZARDS[key]
    return {
        "key": key, "label": label, "score": score, "risk_points": points,
        "type": "natural" if key in NATURAL_HAZARDS else "man-made",
        "emergency": key in EMERGENCY_HAZARDS,
    }


NO_HAZARD_PROMPT = "a photo of an ordinary campus scene with no visible hazard"

SUGGESTED_TITLES = {
    "Facility": "Damaged campus facility",
    "Electrical": "Electrical problem",
    "Plumbing": "Plumbing problem",
    "HVAC": "Heating or air-conditioning problem",
    "IT": "IT equipment or network problem",
    "Cleaning": "Cleaning needed",
    "Safety": "Possible safety hazard",
    "Other": "Campus issue",
}


def _threshold(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, default))
    except ValueError:
        return default


# Below these, the photo is treated as unclear and the student is asked to describe it.
CATEGORY_MIN_SCORE = _threshold("IMAGE_CATEGORY_MIN_SCORE", 0.35)
CATEGORY_MIN_MARGIN = _threshold("IMAGE_CATEGORY_MIN_MARGIN", 0.10)
HAZARD_MIN_SCORE = _threshold("IMAGE_HAZARD_MIN_SCORE", 0.45)


def _pairs(predictions) -> list[tuple[str, float]]:
    """Accept huggingface_hub output objects or plain dicts; sort by score."""
    pairs = []
    for item in predictions or []:
        label = item["label"] if isinstance(item, dict) else item.label
        score = item["score"] if isinstance(item, dict) else item.score
        pairs.append((label, float(score)))
    return sorted(pairs, key=lambda pair: pair[1], reverse=True)


def interpret_predictions(category_predictions, hazard_predictions, model: str) -> dict:
    """Turn raw zero-shot scores into a reviewable, honest suggestion."""
    prompt_to_category = {prompt: category for category, prompt in CANDIDATE_LABELS.items()}
    category_scores = {}
    for prompt, score in _pairs(category_predictions):
        category = prompt_to_category.get(prompt)
        if category is None:
            raise RuntimeError("The image model returned an unknown category")
        category_scores[category] = round(score, 4)
    if not category_scores:
        raise RuntimeError("The image model returned no predictions")
    ranked = sorted(category_scores.items(), key=lambda pair: pair[1], reverse=True)
    best_category, best_score = ranked[0]
    margin = best_score - (ranked[1][1] if len(ranked) > 1 else 0.0)

    hazard = None
    if hazard_predictions:
        prompt_to_hazard = {prompt: key for key, (prompt, *_rest) in HAZARDS.items()}
        top_prompt, top_score = _pairs(hazard_predictions)[0]
        key = prompt_to_hazard.get(top_prompt)
        if key and top_score >= HAZARD_MIN_SCORE:
            hazard = hazard_info(key, round(top_score, 4))

    category = best_category
    uncertain = best_score < CATEGORY_MIN_SCORE or margin < CATEGORY_MIN_MARGIN or best_category == "Other"
    if uncertain and hazard:
        # A confident hazard is meaningful on its own; route by the hazard.
        category = HAZARDS[hazard["key"]][3]
        uncertain = False

    result = {
        "category": category,
        "score": category_scores.get(category, best_score),
        "model": model,
        "method": "zero-shot CLIP (not trained on campus photos)",
        "category_scores": category_scores,
        "top_categories": [{"category": c, "score": s} for c, s in ranked[:3]],
        "hazard": hazard,
        "needs_more_info": uncertain,
        "requires_human_review": True,
        "suggested_title": None,
        "suggested_description": None,
        "message": None,
        "recommended_department": suggest_department(category),
        # Qualitative: CLIP scores are relative similarities between prompts, not calibrated accuracy.
        "match_strength": "uncertain" if uncertain else ("strong" if best_score >= 0.6 and margin >= 0.25 else "moderate"),
        "suggested_severity": HAZARD_SEVERITY.get(hazard["key"]) if hazard else None,
        # From the photo alone. The final priority is set on submit, using the description too.
        "estimated_priority": ("High" if hazard and hazard["risk_points"] >= 5 else "Medium" if hazard else None),
    }
    if uncertain:
        result["message"] = "The photo is not clear enough to identify the problem. Please add a short title and description."
        return result

    if hazard:
        title = f"Possible {hazard['label'].lower()}"
        seen = f"possible {hazard['label'].lower()}"
    else:
        title = SUGGESTED_TITLES[category]
        seen = f"a {SUGGESTED_TITLES[category].lower()}"
    result["suggested_title"] = title
    result["suggested_description"] = (
        f"Photo report. The image appears to show {seen}. "
        "This text was suggested automatically from the photo and should be checked by the reporter and staff."
    )
    result["message"] = "Suggested from the photo. Please review before submitting."
    return result


def classify_campus_image(image_bytes: bytes, token: str, model: str) -> dict:
    """Run the category and hazard passes and return an interpreted suggestion."""
    client = InferenceClient(provider="auto", api_key=token, timeout=30)
    category_predictions = client.zero_shot_image_classification(
        image_bytes,
        candidate_labels=list(CANDIDATE_LABELS.values()),
        hypothesis_template="This is {0}.",
        model=model,
    )
    try:
        hazard_predictions = client.zero_shot_image_classification(
            image_bytes,
            candidate_labels=[prompt for prompt, *_ in HAZARDS.values()] + [NO_HAZARD_PROMPT],
            hypothesis_template="This is {0}.",
            model=model,
        )
    except Exception:
        hazard_predictions = None  # hazard detection is optional; category still useful
    return interpret_predictions(category_predictions, hazard_predictions, model)


# ---------------------------------------------------------------------------
# Vision-language model path (default)
# ---------------------------------------------------------------------------
DEFAULT_VISION_MODELS = ("google/gemma-4-26B-A4B-it", "Qwen/Qwen3-VL-8B-Instruct")
DEFAULT_GEMINI_MODELS = ("gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.1-flash-lite", "gemini-3.5-flash")
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

# The model states a match level, not a probability. These fixed weights turn that
# level into inputs for the text+photo fusion in services.choose_category. They are
# design constants, not measured accuracy, and are never shown to users as numbers.
MATCH_WEIGHT = {"strong": 0.8, "possible": 0.55}
ALTERNATIVE_WEIGHTS = (0.15, 0.1)
HAZARD_WEIGHT = {"clear": 0.9, "possible": 0.6}


def vision_models() -> list[str]:
    configured = [m.strip() for m in os.getenv("HF_VISION_MODELS", "").split(",") if m.strip()]
    return configured or list(DEFAULT_VISION_MODELS)


def gemini_models() -> list[str]:
    configured = [m.strip() for m in os.getenv("GEMINI_MODELS", "").split(",") if m.strip()]
    return configured or list(DEFAULT_GEMINI_MODELS)


def build_vision_prompt() -> str:
    categories = "\n".join(f"- {key}: {text.removeprefix('a photo of ')}" for key, text in CANDIDATE_LABELS.items())
    hazards = "\n".join(f"- {key}: {prompt.removeprefix('a photo of ')}" for key, (prompt, *_rest) in HAZARDS.items())
    return (
        "You help route campus maintenance reports. Look at the photo and answer with JSON only, no other text.\n"
        "Categories (pick exactly one key):\n" f"{categories}\n"
        "Hazards, natural and man-made (list only hazards that are actually visible, most dangerous first, at most 3):\n" f"{hazards}\n"
        "JSON format:\n"
        '{"category": "<category key>", "match": "strong" | "possible" | "unclear", '
        '"alternatives": ["<up to 2 other plausible category keys>"], '
        '"hazards": [{"key": "<hazard key>", "visible": "clear" | "possible", "box": [ymin, xmin, ymax, xmax]}], '
        '"issue_box": [ymin, xmin, ymax, xmax], '
        '"seen": "<what is visible, at most 12 words>"}\n'
        '"box" and "issue_box" mark where the hazard and the main problem are in the photo, as integers from 0 to 1000 '
        '(0,0 is the top-left corner). Leave a box out when you cannot point to it.\n'
        'Use "unclear" when the photo does not clearly show a campus maintenance problem. Do not guess.'
    )


def _parse_json(text: str) -> dict:
    text = re.sub(r"<think>.*?</think>", "", text or "", flags=re.S)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        raise RuntimeError("The vision model did not return JSON")
    return json.loads(text[start:end + 1])


def _box(value) -> list[int] | None:
    """A model box [ymin, xmin, ymax, xmax] on a 0-1000 scale, or None when it is not usable."""
    if not isinstance(value, (list, tuple)) or len(value) != 4:
        return None
    try:
        ymin, xmin, ymax, xmax = (int(round(float(v))) for v in value)
    except (TypeError, ValueError):
        return None
    if not (0 <= ymin < ymax <= 1000 and 0 <= xmin < xmax <= 1000):
        return None
    if (ymax - ymin) * (xmax - xmin) < 400:  # a speck, not a region
        return None
    return [ymin, xmin, ymax, xmax]


def interpret_vision_answer(answer: dict, model: str) -> dict:
    """Turn the model's JSON answer into the same reviewable result as the CLIP path."""
    category = answer.get("category")
    match = str(answer.get("match", "unclear")).lower()
    valid_category = category in CANDIDATE_LABELS

    found = []
    raw = answer.get("hazards")
    if not isinstance(raw, list):  # older single-hazard answer format
        raw = [{"key": answer.get("hazard"), "visible": answer.get("hazard_visible", "none")}]
    for item in raw:
        if not isinstance(item, dict):
            continue
        key, visible = item.get("key"), str(item.get("visible", "none")).lower()
        if key in HAZARDS and visible in HAZARD_WEIGHT and key not in [h["key"] for h in found]:
            info = hazard_info(key, HAZARD_WEIGHT[visible])
            box = _box(item.get("box"))
            if box:
                info["box"] = box
            found.append(info)
    # The most dangerous hazard leads (risk points, then the model's own order).
    found.sort(key=lambda h: -h["risk_points"])
    hazard = found[0] if found else None
    other_hazards = found[1:3]

    uncertain = not valid_category or match not in MATCH_WEIGHT or category == "Other"
    if uncertain and hazard:
        category, match, uncertain = HAZARDS[hazard["key"]][3], "possible", False
    if not valid_category and not hazard:
        category = "Other"

    category_scores = {}
    if not uncertain:
        category_scores[category] = MATCH_WEIGHT[match]
        alternatives = [a for a in answer.get("alternatives") or [] if a in CANDIDATE_LABELS and a not in (category, "Other")]
        for alt, weight in zip(alternatives, ALTERNATIVE_WEIGHTS):
            category_scores[alt] = weight
    ranked = sorted(category_scores.items(), key=lambda pair: pair[1], reverse=True)

    result = {
        "category": category,
        "score": category_scores.get(category, 0.0),
        "model": model,
        "method": "zero-shot vision-language model (not trained on campus photos)",
        "category_scores": category_scores or None,
        "top_categories": [{"category": c, "score": s} for c, s in ranked[:3]],
        "hazard": hazard,
        "other_hazards": other_hazards,
        "needs_more_info": uncertain,
        "requires_human_review": True,
        "suggested_title": None,
        "suggested_description": None,
        "message": None,
        "recommended_department": suggest_department(category),
        "match_strength": "uncertain" if uncertain else ("strong" if match == "strong" else "moderate"),
        "suggested_severity": HAZARD_SEVERITY.get(hazard["key"]) if hazard else None,
        "estimated_priority": ("High" if hazard and hazard["risk_points"] >= 5 else "Medium" if hazard else None),
        "issue_box": None if uncertain else _box(answer.get("issue_box")),
    }
    if uncertain:
        unrelated = valid_category and category == "Other" and match in MATCH_WEIGHT
        result["message"] = (
            "This photo does not look like a campus facility problem. If something is wrong, please add a short title and description."
            if unrelated else
            "The photo is not clear enough to identify the problem. Please add a short title and description."
        )
        return result

    seen = re.sub(r"\s+", " ", str(answer.get("seen") or "")).strip().rstrip(".")[:120]
    if hazard:
        title = f"Possible {hazard['label'].lower()}"
        seen = seen or f"possible {hazard['label'].lower()}"
    else:
        title = SUGGESTED_TITLES[category]
        seen = seen or f"a {SUGGESTED_TITLES[category].lower()}"
    result["suggested_title"] = title
    result["suggested_description"] = (
        f"Photo report. The image appears to show {seen[:1].lower() + seen[1:]}. "
        "This text was suggested automatically from the photo and should be checked by the reporter and staff."
    )
    if other_hazards:
        result["suggested_description"] = result["suggested_description"].replace(
            ". This text was suggested", f". Other possible hazards: {', '.join(h['label'].lower() for h in other_hazards)}. This text was suggested", 1)
    result["message"] = "Suggested from the photo. Please review before submitting."
    if any(h["emergency"] for h in found):
        result["message"] = "Possible emergency. If anyone is in danger, call 119 or campus security now, then finish this report."
    return result


MAX_SIDE = 1024  # pixels; providers reject or slow down on large phone photos


def prepare_image(image_bytes: bytes, mime: str) -> tuple[bytes, str]:
    """Shrink to at most MAX_SIDE pixels and re-encode as JPEG. Falls back to the original."""
    try:
        from io import BytesIO

        from PIL import Image, ImageOps

        with Image.open(BytesIO(image_bytes)) as img:
            img = ImageOps.exif_transpose(img).convert("RGB")
            img.thumbnail((MAX_SIDE, MAX_SIDE))
            out = BytesIO()
            img.save(out, format="JPEG", quality=85)
            return out.getvalue(), "image/jpeg"
    except Exception:
        return image_bytes, mime


def _describe_error(exc: Exception) -> str:
    """Short, readable reason from a provider error, including the response body if any."""
    response = getattr(exc, "response", None)
    status = getattr(response, "status_code", None)
    body = ""
    try:
        body = (response.text or "") if response is not None else ""
    except Exception:
        body = ""
    detail = " ".join(f"{type(exc).__name__} {status or ''} {body or exc}".split())
    return detail[:300]


def classify_with_vision_model(image_bytes: bytes, token: str, mime: str = "image/jpeg") -> dict:
    """Ask each configured vision model in turn; return the first usable answer."""
    image_bytes, mime = prepare_image(image_bytes, mime)
    client = InferenceClient(provider="auto", api_key=token, timeout=25)
    data_url = f"data:{mime};base64,{base64.b64encode(image_bytes).decode()}"
    messages = [{"role": "user", "content": [
        {"type": "image_url", "image_url": {"url": data_url}},
        {"type": "text", "text": build_vision_prompt()},
    ]}]
    errors = []
    for model in vision_models():
        try:
            response = client.chat_completion(messages=messages, model=model, max_tokens=300)
            return interpret_vision_answer(_parse_json(response.choices[0].message.content), model)
        except Exception as exc:  # try the next hosted model
            errors.append(f"{model}: {_describe_error(exc)}")
    raise RuntimeError("No hosted vision model answered. " + " | ".join(errors))


def classify_with_gemini(image_bytes: bytes, api_key: str, mime: str = "image/jpeg") -> dict:
    """Ask each configured Gemini model in turn (Google AI Studio free tier works)."""
    import httpx

    image_bytes, mime = prepare_image(image_bytes, mime)
    body = {
        "contents": [{"role": "user", "parts": [
            {"inline_data": {"mime_type": mime, "data": base64.b64encode(image_bytes).decode()}},
            {"text": build_vision_prompt()},
        ]}],
        "generationConfig": {"responseMimeType": "application/json", "maxOutputTokens": 2048},
    }
    errors = []
    for model in gemini_models():
        try:
            response = httpx.post(GEMINI_URL.format(model=model), json=body, headers={"x-goog-api-key": api_key}, timeout=30)
            response.raise_for_status()
            parts = response.json()["candidates"][0]["content"]["parts"]
            text = "".join(part.get("text", "") for part in parts if not part.get("thought"))
            return interpret_vision_answer(_parse_json(text), model)
        except Exception as exc:  # try the next model
            errors.append(f"{model}: {_describe_error(exc)}")
    raise RuntimeError("No Gemini model answered. " + " | ".join(errors))


def analyse_photo(image_bytes: bytes, token: str | None, mime: str = "image/jpeg", gemini_key: str | None = None) -> dict:
    """Entry point used by the API.

    Order: Gemini (if GEMINI_API_KEY is set), then Hugging Face vision models (if
    HF_TOKEN is set). IMAGE_ANALYSIS_BACKEND=clip forces the old CLIP path.
    """
    if os.getenv("IMAGE_ANALYSIS_BACKEND", "vision").lower() == "clip":
        return classify_campus_image(image_bytes, token, os.getenv("HF_IMAGE_MODEL", "openai/clip-vit-large-patch14"))
    errors = []
    if gemini_key:
        try:
            return classify_with_gemini(image_bytes, gemini_key, mime)
        except Exception as exc:
            errors.append(str(exc))
    if token:
        try:
            return classify_with_vision_model(image_bytes, token, mime)
        except Exception as exc:
            errors.append(str(exc))
    if not errors:
        raise RuntimeError("No image recognition key is configured")
    raise RuntimeError(" || ".join(errors))
