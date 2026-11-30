"""Historical resolution times and the extended priority model (feature 5)."""
import unittest
from datetime import datetime, timedelta, timezone

from app.history import MIN_SAMPLES, lookup, resolution_table
from app.priority_model import PriorityModel, features

T0 = datetime(2026, 11, 1, tzinfo=timezone.utc)


def row(category, building, hours):
    return {"category": category, "building": building, "created_at": T0, "resolved_at": T0 + timedelta(hours=hours)}


class HistoryTests(unittest.TestCase):
    def test_median_per_group_with_minimum_samples(self):
        table = resolution_table([row("Plumbing", "Library", h) for h in (10, 20, 30)] + [row("HVAC", "Library", 5)])
        self.assertEqual(table[("bc", "library", "Plumbing")], (20, 3))
        self.assertNotIn(("c", "HVAC"), table)  # one report is not enough
        self.assertEqual(MIN_SAMPLES, 3)

    def test_lookup_falls_back_from_building_to_category_to_all(self):
        table = resolution_table([row("Plumbing", "Library", h) for h in (10, 20, 30)] + [row("Plumbing", "Dorm A", h) for h in (40, 50, 60)])
        self.assertEqual(lookup(table, "Plumbing", "Library")[:2], (20, "building and category"))
        self.assertEqual(lookup(table, "Plumbing", "Gym")[:2], (35.0, "category"))
        self.assertEqual(lookup(table, "HVAC", "Gym")[:2], (35.0, "all reports"))
        self.assertEqual(lookup({}, "HVAC", None), (None, "none", 0))

    def test_unresolved_and_negative_times_are_ignored(self):
        rows = [row("IT", "Lab", 5)] * 3 + [{"category": "IT", "building": "Lab", "created_at": T0, "resolved_at": None},
                                             {"category": "IT", "building": "Lab", "created_at": T0, "resolved_at": T0 - timedelta(hours=1)}]
        self.assertEqual(resolution_table(rows)[("c", "IT")], (5, 3))


class ExtendedModelTests(unittest.TestCase):
    def test_without_history_the_model_is_the_baseline(self):
        model = PriorityModel()
        self.assertFalse(model.use_history)
        self.assertEqual(len(model._vector("IT", "a", "b", "Library", 0)), len(features("IT", "a", "b", "Library", 0)))

    def test_history_adds_an_input_and_an_explanation(self):
        table = resolution_table([row("Plumbing", "Library", h) for h in (10, 20, 30)])
        model = PriorityModel(history_table=table)
        self.assertTrue(model.use_history)
        r = model.predict("Plumbing", "Leak", "Pipe leaking", "Library restroom", 0, "Library")
        self.assertTrue(any("took about 20 h" in f for f in r["factors"]))

    def test_confirmed_reports_are_added_to_training(self):
        confirmed = [{"title": "Sink blocked", "description": "Water not draining", "location": "Library", "category": "Plumbing", "building": "Library", "priority": "High", "risk_score": 0}]
        model = PriorityModel(confirmed_rows=confirmed)
        self.assertEqual((model.confirmed_rows, model.training_rows), (1, model.sample_rows + 1))


if __name__ == "__main__":
    unittest.main()
