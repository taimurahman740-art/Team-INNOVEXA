"""Threshold calibration for photo analysis (replays the app's decision rules)."""
import unittest

from app.calibration import category_decision, hazard_decision, recommend, sweep_hazards


def rec(category, scores, hazard="none", hazard_scores=None):
    return {"file": "x.jpg", "category": category, "hazard": hazard, "category_scores": scores, "hazard_scores": hazard_scores or {"none": 0.9, "water_pooling": 0.1}}


class CalibrationTests(unittest.TestCase):
    def test_category_rules_match_the_app(self):
        self.assertEqual(category_decision({"Plumbing": 0.7, "Facility": 0.2}, 0.35, 0.10), "Plumbing")
        self.assertIsNone(category_decision({"Plumbing": 0.30, "Facility": 0.25}, 0.35, 0.10))  # too weak
        self.assertIsNone(category_decision({"Plumbing": 0.45, "Facility": 0.40}, 0.35, 0.10))  # too close
        self.assertIsNone(category_decision({"Other": 0.9, "Facility": 0.1}, 0.35, 0.10))        # unrelated photo

    def test_hazard_rule(self):
        self.assertEqual(hazard_decision({"exposed_wiring": 0.6, "none": 0.4}, 0.45), "exposed_wiring")
        self.assertEqual(hazard_decision({"exposed_wiring": 0.4, "none": 0.3}, 0.45), "none")

    def test_hazard_sweep_counts(self):
        records = [rec("Electrical", {"Electrical": 0.8}, "exposed_wiring", {"exposed_wiring": 0.7, "none": 0.3}),
                   rec("Facility", {"Facility": 0.8}, "none", {"broken_glass": 0.5, "none": 0.5})]
        row = [r for r in sweep_hazards(records) if r["threshold"] == 0.6][0]
        self.assertEqual((row["tp"], row["fp"], row["fn"]), (1, 0, 0))

    def test_recommendation_prefers_accuracy_with_enough_coverage(self):
        records = [rec("Plumbing", {"Plumbing": 0.8, "Facility": 0.1}) for _ in range(6)] + [rec("Plumbing", {"Facility": 0.40, "Plumbing": 0.35}) for _ in range(2)]  # weak and wrong
        best = recommend(records)["category"]
        self.assertEqual(best["accuracy"], 1.0)
        self.assertGreaterEqual(best["coverage"], 0.6)


if __name__ == "__main__":
    unittest.main()
