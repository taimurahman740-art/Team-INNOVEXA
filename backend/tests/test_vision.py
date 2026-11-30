import json
import os
import sys
import types
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import image_recognition as ir
from app.schemas import ImageAnalysis
from app.services import choose_category, merge_image_hazard_risk


def reply(payload):
    text = payload if isinstance(payload, str) else json.dumps(payload)
    return types.SimpleNamespace(choices=[types.SimpleNamespace(message=types.SimpleNamespace(content=text))])


class FakeClient:
    answers = {}
    calls = []

    def __init__(self, **_kwargs):
        pass

    def chat_completion(self, messages, model, **_kwargs):
        FakeClient.calls.append(model)
        answer = FakeClient.answers[model]
        if isinstance(answer, Exception):
            raise answer
        return reply(answer)


class VisionModelTests(unittest.TestCase):
    def setUp(self):
        FakeClient.calls = []
        patcher = mock.patch.object(ir, "InferenceClient", FakeClient)
        patcher.start()
        self.addCleanup(patcher.stop)
        os.environ.pop("HF_VISION_MODELS", None)
        os.environ.pop("IMAGE_ANALYSIS_BACKEND", None)
        self.first = ir.DEFAULT_VISION_MODELS[0]

    def test_clear_photo_gives_category_and_suggestion(self):
        FakeClient.answers = {self.first: {"category": "Plumbing", "match": "strong", "alternatives": ["Facility"], "hazard": "none", "hazard_visible": "none", "seen": "A leaking pipe under a sink"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertEqual(result["category"], "Plumbing")
        self.assertEqual(result["match_strength"], "strong")
        self.assertFalse(result["needs_more_info"])
        self.assertIn("a leaking pipe under a sink", result["suggested_description"])
        self.assertEqual([c["category"] for c in result["top_categories"]], ["Plumbing", "Facility"])
        ImageAnalysis(**result)  # accepted by the submit schema

    def test_fire_photo_is_a_high_severity_safety_hazard(self):
        FakeClient.answers = {self.first: {"category": "Safety", "match": "strong", "alternatives": [], "hazard": "fire_smoke", "hazard_visible": "clear", "seen": "A building on fire at night"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertEqual(result["category"], "Safety")
        self.assertEqual(result["hazard"]["key"], "fire_smoke")
        self.assertEqual(result["suggested_severity"], "High")
        self.assertEqual(result["estimated_priority"], "High")
        score, level, _ = merge_image_hazard_risk(0, [], result)
        self.assertEqual((score, level), (5, "High"))
        ImageAnalysis(**result)

    def test_flood_photo_is_a_high_severity_safety_hazard(self):
        FakeClient.answers = {self.first: {"category": "Safety", "match": "strong", "hazard": "flooding", "hazard_visible": "clear", "seen": "Flood water covering buildings and roads"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertEqual((result["category"], result["hazard"]["key"], result["suggested_severity"]), ("Safety", "flooding", "High"))
        ImageAnalysis(**result)

    def test_unrelated_photo_says_so(self):
        FakeClient.answers = {self.first: {"category": "Other", "match": "strong", "hazard": "none", "hazard_visible": "none", "seen": "a plate of food"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertTrue(result["needs_more_info"])
        self.assertIn("does not look like a campus facility problem", result["message"])

    def test_unclear_photo_asks_for_description(self):
        FakeClient.answers = {self.first: {"category": "Other", "match": "unclear", "hazard": "none", "hazard_visible": "none", "seen": "a cat"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertTrue(result["needs_more_info"])
        self.assertIsNone(result["suggested_title"])
        self.assertEqual(choose_category("", "", False, result)[2], "low_confidence")

    def test_hazard_rescues_unclear_category(self):
        FakeClient.answers = {self.first: {"category": "Other", "match": "unclear", "hazard": "exposed_wiring", "hazard_visible": "possible"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertFalse(result["needs_more_info"])
        self.assertEqual(result["category"], "Electrical")

    def test_invented_labels_are_ignored(self):
        FakeClient.answers = {self.first: {"category": "Lava", "match": "strong", "hazard": "dragons", "hazard_visible": "clear"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertTrue(result["needs_more_info"])
        self.assertIsNone(result["hazard"])

    def test_json_inside_text_and_thinking_is_parsed(self):
        text = '<think>looking</think>Here you go:\n```json\n{"category": "IT", "match": "possible", "hazard": "none", "hazard_visible": "none", "seen": "A projector"}\n```'
        FakeClient.answers = {self.first: text}
        result = ir.analyse_photo(b"img", "token")
        self.assertEqual((result["category"], result["match_strength"]), ("IT", "moderate"))

    def test_falls_back_to_next_model(self):
        second = ir.DEFAULT_VISION_MODELS[1]
        FakeClient.answers = {self.first: RuntimeError("provider down"), second: {"category": "HVAC", "match": "strong", "hazard": "none", "hazard_visible": "none"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertEqual(result["model"], second)
        self.assertEqual(FakeClient.calls[:2], [self.first, second])

    def test_all_models_failing_raises(self):
        FakeClient.answers = {m: RuntimeError("down") for m in ir.DEFAULT_VISION_MODELS}
        with self.assertRaises(RuntimeError):
            ir.analyse_photo(b"img", "token")

    def test_error_message_names_every_model(self):
        FakeClient.answers = {m: RuntimeError(f"bad request for {m}") for m in ir.DEFAULT_VISION_MODELS}
        with self.assertRaises(RuntimeError) as ctx:
            ir.analyse_photo(b"img", "token")
        for model in ir.DEFAULT_VISION_MODELS:
            self.assertIn(model, str(ctx.exception))

    def test_large_photo_is_shrunk_to_jpeg(self):
        from io import BytesIO
        from PIL import Image
        buf = BytesIO()
        Image.new("RGB", (3000, 2000), (200, 30, 30)).save(buf, format="PNG")
        data, mime = ir.prepare_image(buf.getvalue(), "image/png")
        self.assertEqual(mime, "image/jpeg")
        self.assertEqual(max(Image.open(BytesIO(data)).size), ir.MAX_SIDE)

    def test_unreadable_photo_is_sent_unchanged(self):
        self.assertEqual(ir.prepare_image(b"not an image", "image/png"), (b"not an image", "image/png"))

    def test_model_list_can_be_configured(self):
        os.environ["HF_VISION_MODELS"] = "org/a, org/b"
        self.addCleanup(os.environ.pop, "HF_VISION_MODELS", None)
        self.assertEqual(ir.vision_models(), ["org/a", "org/b"])

    def test_prompt_lists_every_category_and_hazard(self):
        prompt = ir.build_vision_prompt()
        for key in list(ir.CANDIDATE_LABELS) + list(ir.HAZARDS):
            self.assertIn(f"- {key}:", prompt)


class FakeResponse:
    def __init__(self, status, payload):
        self.status_code, self._payload = status, payload
        self.text = json.dumps(payload)

    def raise_for_status(self):
        if self.status_code >= 400:
            err = RuntimeError(f"HTTP {self.status_code}")
            err.response = self
            raise err

    def json(self):
        return self._payload


def gemini_ok(answer):
    return FakeResponse(200, {"candidates": [{"content": {"parts": [{"text": "thinking...", "thought": True}, {"text": json.dumps(answer)}]}}]})


class GeminiTests(unittest.TestCase):
    def setUp(self):
        os.environ.pop("GEMINI_MODELS", None)
        os.environ.pop("IMAGE_ANALYSIS_BACKEND", None)
        self.calls = []

    def post(self, responses):
        def fake_post(url, json, headers, timeout):
            self.calls.append((url, headers))
            return responses.pop(0)
        return mock.patch("httpx.post", fake_post)

    def test_gemini_is_used_first_and_key_goes_in_header(self):
        answer = {"category": "Safety", "match": "strong", "hazard": "fire_smoke", "hazard_visible": "clear", "seen": "A building on fire"}
        with self.post([gemini_ok(answer)]):
            result = ir.analyse_photo(b"img", "hf-token", gemini_key="g-key")
        self.assertEqual(result["model"], ir.DEFAULT_GEMINI_MODELS[0])
        self.assertEqual(result["hazard"]["key"], "fire_smoke")
        url, headers = self.calls[0]
        self.assertNotIn("g-key", url)
        self.assertEqual(headers["x-goog-api-key"], "g-key")

    def test_next_gemini_model_after_quota_error(self):
        answer = {"category": "Plumbing", "match": "possible", "hazard": "none", "hazard_visible": "none"}
        with self.post([FakeResponse(429, {"error": {"message": "quota"}}), gemini_ok(answer)]):
            result = ir.analyse_photo(b"img", None, gemini_key="g-key")
        self.assertEqual(result["model"], ir.DEFAULT_GEMINI_MODELS[1])

    def test_falls_back_to_hugging_face_when_gemini_fails(self):
        FakeClient.answers = {ir.DEFAULT_VISION_MODELS[0]: {"category": "IT", "match": "strong", "hazard": "none", "hazard_visible": "none"}}
        failures = [FakeResponse(500, {"error": "down"}) for _ in ir.DEFAULT_GEMINI_MODELS]
        with self.post(failures), mock.patch.object(ir, "InferenceClient", FakeClient):
            result = ir.analyse_photo(b"img", "hf-token", gemini_key="g-key")
        self.assertEqual(result["model"], ir.DEFAULT_VISION_MODELS[0])

    def test_error_lists_gemini_and_hugging_face_reasons(self):
        FakeClient.answers = {m: RuntimeError("402 credits") for m in ir.DEFAULT_VISION_MODELS}
        failures = [FakeResponse(403, {"error": {"message": "API key not valid"}}) for _ in ir.DEFAULT_GEMINI_MODELS]
        with self.post(failures), mock.patch.object(ir, "InferenceClient", FakeClient):
            with self.assertRaises(RuntimeError) as ctx:
                ir.analyse_photo(b"img", "hf-token", gemini_key="g-key")
        self.assertIn("API key not valid", str(ctx.exception))
        self.assertIn("402 credits", str(ctx.exception))

    def test_no_keys_raises(self):
        with self.assertRaises(RuntimeError):
            ir.analyse_photo(b"img", None, gemini_key=None)


if __name__ == "__main__":
    unittest.main()


class HazardCoverageTests(unittest.TestCase):
    def setUp(self):
        patcher = mock.patch.object(ir, "InferenceClient", FakeClient)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.first = ir.DEFAULT_VISION_MODELS[0]

    def test_natural_and_man_made_hazards_are_both_covered(self):
        natural = {k for k in ir.HAZARDS if k in ir.NATURAL_HAZARDS}
        self.assertGreaterEqual(len(natural), 6)
        self.assertGreaterEqual(len(ir.HAZARDS) - len(natural), 12)
        from app.schemas import HazardKey
        self.assertEqual(set(HazardKey.__args__), set(ir.HAZARDS))

    def test_several_hazards_most_dangerous_first(self):
        FakeClient.answers = {self.first: {"category": "Safety", "match": "strong", "hazards": [
            {"key": "broken_glass", "visible": "clear"}, {"key": "earthquake_damage", "visible": "clear"}, {"key": "fall_hazard", "visible": "possible"}],
            "seen": "A building damaged by an earthquake"}}
        result = ir.analyse_photo(b"img", "token")
        self.assertEqual(result["hazard"]["key"], "earthquake_damage")
        self.assertEqual(result["hazard"]["type"], "natural")
        self.assertEqual([h["key"] for h in result["other_hazards"]], ["broken_glass", "fall_hazard"])
        self.assertIn("Possible emergency", result["message"])
        self.assertIn("broken glass", result["suggested_description"])
        ImageAnalysis(**result)
        score, level, reasons = merge_image_hazard_risk(0, [], result)
        self.assertEqual((score, level), (5, "High"))  # only the leading hazard adds points
        self.assertEqual(len(reasons), 3)

    def test_man_made_non_emergency_hazard(self):
        FakeClient.answers = {self.first: {"category": "Cleaning", "match": "strong", "hazards": [{"key": "sharps_biohazard", "visible": "clear"}]}}
        result = ir.analyse_photo(b"img", "token")
        self.assertEqual((result["hazard"]["type"], result["hazard"]["emergency"], result["suggested_severity"]), ("man-made", False, "Medium"))
        self.assertNotIn("emergency", result["message"].lower())


class HazardKeywordTests(unittest.TestCase):
    def test_new_written_hazards_raise_risk(self):
        from app.services import assess_safety_risk, choose_category
        cases = {
            "Earthquake cracked the library wall": "Possible natural disaster damage",
            "Basement is flooded after the typhoon": "Possible natural disaster damage",
            "Chemical spill in the chemistry lab": "Possible chemical or hazardous material",
            "Fallen tree blocking the main path": "Storm or wind damage",
            "Black ice on the stairs near dorm 3": "Slippery snow or ice",
            "Used needles behind the gym": "Sharps or biohazard waste",
            "Open manhole near the parking gate": "Unguarded hole or construction hazard",
        }
        for text, reason in cases.items():
            with self.subTest(text=text):
                self.assertIn(reason, assess_safety_risk(text, "")[2])
        self.assertEqual(choose_category("Chemical spill in lab 204", "strong smell", True, None)[2], "safety_override")

    def test_negated_hazard_is_ignored(self):
        from app.services import assess_safety_risk
        self.assertNotIn("Possible natural disaster damage", assess_safety_risk("No earthquake damage, just a squeaky door", "")[2])
