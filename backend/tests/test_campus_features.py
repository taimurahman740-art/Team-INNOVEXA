"""Campus map, "me too", repair photos, parcel-style tracking and photo hazard boxes."""
import base64
import os
import unittest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.campus import match_building
from app.database import Base, get_db
from app.image_recognition import interpret_vision_answer
from app.routes import router

PNG = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"\0" * 40).decode()


class CampusMatchTests(unittest.TestCase):
    def test_building_names_and_short_forms(self):
        self.assertEqual(match_building("Tongmyong University Library"), 10)
        self.assertEqual(match_building("중앙도서관 3층"), 10)
        self.assertEqual(match_building("ICT 1관 204호"), 15)
        self.assertEqual(match_building("ict building #2"), 13)
        self.assertEqual(match_building("국제대학 본관"), 19)  # not the main office (본관)
        self.assertEqual(match_building("본관 1층"), 1)
        self.assertEqual(match_building(None, "Student Union, 2F"), 6)
        # names from the older illustrated campus map land on the same buildings
        self.assertEqual(match_building("제1공학관 301호"), 12)
        self.assertEqual(match_building("사회과학관"), 2)
        self.assertEqual(match_building("학생휴게점(편의점)"), 41)

    def test_unknown_places_are_not_guessed(self):
        self.assertIsNone(match_building("Engineering Building"))
        self.assertIsNone(match_building("", None))


class PhotoBoxTests(unittest.TestCase):
    def test_boxes_are_kept_only_when_valid(self):
        answer = {"category": "Electrical", "match": "strong", "issue_box": [100, 200, 600, 700],
                  "hazards": [{"key": "exposed_wiring", "visible": "clear", "box": [120, 220, 500, 650]},
                              {"key": "broken_glass", "visible": "possible", "box": [900, 10, 800, 20]}]}
        result = interpret_vision_answer(answer, "test-model")
        self.assertEqual(result["issue_box"], [100, 200, 600, 700])
        self.assertEqual(result["hazard"]["box"], [120, 220, 500, 650])
        self.assertNotIn("box", result["other_hazards"][0])  # ymin > ymax: dropped, not guessed


class CampusFeatureApiTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.Session = sessionmaker(bind=self.engine, autoflush=False, autocommit=False)
        Base.metadata.create_all(bind=self.engine)

        def override_get_db():
            db = self.Session()
            try:
                yield db
            finally:
                db.close()
        app = FastAPI(); app.include_router(router); app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(app)
        self.env = patch.dict(os.environ, {"STAFF_TOKEN_SECRET": "test-secret-value-with-at-least-32-characters", "STAFF_BOOTSTRAP_KEY": "test-bootstrap-key"})
        self.env.start()

    def tearDown(self):
        self.env.stop(); self.client.close(); Base.metadata.drop_all(bind=self.engine); self.engine.dispose()

    def report(self, **overrides):
        data = {"title": "Light flickering in corridor", "description": "The corridor light flickers all day.", "location": "Library, Floor 3", "building": "Library", "category": "Electrical"}
        data.update(overrides)
        r = self.client.post("/issues", json=data); self.assertEqual(r.status_code, 201, r.text); return r.json()

    def admin_token(self):
        r = self.client.post("/issues/staff/bootstrap", json={"bootstrap_key": "test-bootstrap-key", "email": "admin@campus.test", "full_name": "Campus Admin", "password": "secure-admin-password", "department": "Campus Administration"})
        self.assertEqual(r.status_code, 201, r.text); return r.json()["access_token"]

    def test_campus_map_counts_open_reports_per_building(self):
        self.report(); self.report(building="ICT 1관", location="ICT 1관 204호", category="IT")
        self.report(building="Somewhere else", location="Unknown spot")
        data = self.client.get("/issues/campus-map").json()
        by_id = {b["id"]: b for b in data["buildings"]}
        self.assertEqual(by_id[10]["open"], 1); self.assertEqual(by_id[15]["categories"], {"IT": 1})
        self.assertEqual(data["other_open"], 1)
        self.assertNotIn("title", str(data))  # counts only

    def test_me_too_counts_each_device_once_and_raises_priority(self):
        issue = self.report(priority="Low")
        first = self.client.post(f"/issues/{issue['id']}/me-too", json={"device_id": "device-aaaaaaaa"}).json()
        again = self.client.post(f"/issues/{issue['id']}/me-too", json={"device_id": "device-aaaaaaaa"}).json()
        self.assertEqual((first["count"], again["count"]), (1, 1))
        for n in ("bbbbbbbb", "cccccccc"):
            last = self.client.post(f"/issues/{issue['id']}/me-too", json={"device_id": "device-" + n}).json()
        self.assertEqual(last["count"], 3)
        if issue["priority"] == "Low":
            self.assertEqual(last["priority"], "Medium")
        public = self.client.get("/issues").json()[0]
        self.assertEqual(public["me_too"], 3)
        self.assertEqual(self.client.post(f"/issues/{issue['id']}/me-too", json={"device_id": "bad id!"}).status_code, 422)

    def test_repair_photo_and_parcel_tracking(self):
        token = self.admin_token(); issue = self.report(image_data=PNG)
        tracked = self.client.get("/issues/track/" + issue["tracking_code"] + "?photos=true").json()
        self.assertEqual(tracked["photo"], PNG); self.assertIsNone(tracked["resolution_image"]); self.assertFalse(tracked["assigned"])
        # background status checks get no photos, only whether there is one
        quick = self.client.get("/issues/track/" + issue["tracking_code"]).json()
        self.assertIsNone(quick["photo"]); self.assertTrue(quick["has_photo"])
        bad = self.client.patch(f"/issues/{issue['id']}/status", headers={"Authorization": "Bearer " + token}, json={"status": "Resolved", "resolution_image": "data:image/png;base64,AAAA"})
        self.assertEqual(bad.status_code, 422)
        ok = self.client.patch(f"/issues/{issue['id']}/status", headers={"Authorization": "Bearer " + token}, json={"status": "Resolved", "resolution_image": PNG})
        self.assertEqual(ok.status_code, 200, ok.text)
        after = self.client.get("/issues/track/" + issue["tracking_code"] + "?photos=true").json()
        self.assertEqual(after["resolution_image"], PNG); self.assertIsNone(after["expected_hours"])
        self.assertEqual(self.client.post(f"/issues/{issue['id']}/me-too", json={"device_id": "device-aaaaaaaa"}).status_code, 409)


class FixFeedbackApiTests(CampusFeatureApiTests):
    """"Is it really fixed?": the reporter closes or reopens a resolved report with their tracking code."""

    def resolved(self):
        token = self.admin_token(); issue = self.report()
        r = self.client.patch(f"/issues/{issue['id']}/status", headers={"Authorization": "Bearer " + token}, json={"status": "Resolved"})
        self.assertEqual(r.status_code, 200, r.text)
        return token, issue

    def test_only_resolved_reports_take_an_answer(self):
        issue = self.report()
        r = self.client.post(f"/issues/track/{issue['tracking_code']}/feedback", json={"fixed": True})
        self.assertEqual(r.status_code, 409)
        self.assertEqual(self.client.post("/issues/track/INX-NOPE/feedback", json={"fixed": True}).status_code, 404)

    def test_yes_fixed_closes_the_report(self):
        token, issue = self.resolved()
        r = self.client.post(f"/issues/track/{issue['tracking_code'].lower()}/feedback", json={"fixed": True})
        self.assertEqual(r.json(), {"status": "Closed", "fixed": True})
        tracked = self.client.get("/issues/track/" + issue["tracking_code"]).json()
        self.assertEqual(tracked["status"], "Closed"); self.assertEqual(tracked["fix_feedback"]["result"], "fixed")
        self.assertEqual(tracked["history"][-1]["new_status"], "Closed")
        # answered once: a closed report takes no second answer
        self.assertEqual(self.client.post(f"/issues/track/{issue['tracking_code']}/feedback", json={"fixed": False}).status_code, 409)
        self.assertEqual(self.client.get("/issues/escalations", headers={"Authorization": "Bearer " + token}).json(), [])

    def test_still_broken_reopens_and_alerts_administrators(self):
        token, issue = self.resolved()
        r = self.client.post(f"/issues/track/{issue['tracking_code']}/feedback", json={"fixed": False, "note": "  Still flickering at night  "})
        self.assertEqual(r.json(), {"status": "In Progress", "fixed": False})
        staff = self.client.get(f"/issues/{issue['id']}/history", headers={"Authorization": "Bearer " + token}).json()
        self.assertEqual((staff[-1]["old_status"], staff[-1]["new_status"], staff[-1]["changed_by"]), ("Resolved", "In Progress", "reporter"))
        full = [i for i in self.client.get("/issues/staff", headers={"Authorization": "Bearer " + token}).json() if i["id"] == issue["id"]][0]
        self.assertEqual(full["ai_analysis"]["fix_feedback"][-1]["note"], "Still flickering at night")
        tracked = self.client.get("/issues/track/" + issue["tracking_code"]).json()
        self.assertEqual(tracked["fix_feedback"]["result"], "broken"); self.assertNotIn("note", tracked["fix_feedback"])
        alerts = self.client.get("/issues/escalations", headers={"Authorization": "Bearer " + token}).json()
        self.assertEqual([(a["kind"], a["reason"]) for a in alerts], [("reopened", "Reporter says it is still broken.")])
        # staff fix it again; the reporter can answer again
        self.client.patch(f"/issues/{issue['id']}/status", headers={"Authorization": "Bearer " + token}, json={"status": "Resolved"})
        again = self.client.post(f"/issues/track/{issue['tracking_code']}/feedback", json={"fixed": True}).json()
        self.assertEqual(again["status"], "Closed")
        self.assertEqual(self.client.post(f"/issues/track/{issue['tracking_code']}/feedback", json={"fixed": False, "note": "x" * 301}).status_code, 422)


class DeleteReportApiTests(CampusFeatureApiTests):
    """Administrators can permanently delete a report to free database space."""

    def test_admin_deletes_report_with_its_history_and_alerts(self):
        from app.models import Escalation, Issue, IssueStatusHistory
        token = self.admin_token(); h = {"Authorization": "Bearer " + token}
        keep = self.report(title="Keep this one")
        gone = self.report()
        with self.Session() as db:  # a stored photo, as an upload would leave it
            db.get(Issue, gone["id"]).image_data = "data:image/png;base64," + "A" * 400; db.commit()
        self.client.patch(f"/issues/{gone['id']}/status", headers=h, json={"status": "Resolved"})
        self.client.post(f"/issues/track/{gone['tracking_code']}/feedback", json={"fixed": False})  # creates an alert
        r = self.client.delete(f"/issues/{gone['id']}", headers=h)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["deleted"], True); self.assertGreater(r.json()["photo_bytes_freed"], 400)
        with self.Session() as db:
            self.assertIsNone(db.get(Issue, gone["id"]))
            self.assertEqual(db.query(IssueStatusHistory).filter_by(issue_id=gone["id"]).count(), 0)
            self.assertEqual(db.query(Escalation).filter_by(issue_id=gone["id"]).count(), 0)
            self.assertIsNotNone(db.get(Issue, keep["id"]))
            self.assertGreater(db.query(IssueStatusHistory).filter_by(issue_id=keep["id"]).count(), 0)
        self.assertEqual(self.client.get("/issues/track/" + gone["tracking_code"]).status_code, 404)
        self.assertEqual(self.client.delete(f"/issues/{gone['id']}", headers=h).status_code, 404)

    def test_only_administrators_can_delete(self):
        issue = self.report()
        self.assertIn(self.client.delete(f"/issues/{issue['id']}").status_code, (401, 403))
        token = self.admin_token(); h = {"Authorization": "Bearer " + token}
        self.client.post("/issues/staff/users", headers=h, json={"email": "tech@campus.test", "full_name": "Tech", "password": "secure-staff-password", "department": "Electrical Maintenance", "role": "staff"})
        staff = self.client.post("/issues/staff/login", json={"email": "tech@campus.test", "password": "secure-staff-password"}).json()["access_token"]
        self.assertEqual(self.client.delete(f"/issues/{issue['id']}", headers={"Authorization": "Bearer " + staff}).status_code, 403)
        self.assertEqual(self.client.get("/issues/track/" + issue["tracking_code"]).status_code, 200)


class PhotoTransferTests(CampusFeatureApiTests):
    """Photos are read from the database only when someone opens them (Neon counts every byte read)."""

    def queries_during(self, fn):
        from sqlalchemy import event
        seen = []
        listener = lambda conn, cursor, statement, params, context, many: seen.append(statement)
        event.listen(self.engine, "before_cursor_execute", listener)
        try:
            fn()
        finally:
            event.remove(self.engine, "before_cursor_execute", listener)
        return seen

    def loads_photo(self, statements):
        return [q for q in statements if "issues.image_data AS" in q or "issues.resolution_image AS" in q]

    def test_lists_counts_and_map_never_read_photos(self):
        token = self.admin_token(); h = {"Authorization": "Bearer " + token}
        for k in range(3):
            self.report(title=f"Photo report {k}", image_data=PNG)
        def browse():
            for url in ("/issues", "/issues/staff", "/issues/campus-map", "/issues/resolved"):
                self.assertEqual(self.client.get(url, headers=h).status_code, 200, url)
        self.assertEqual(self.loads_photo(self.queries_during(browse)), [])
        staff = self.client.get("/issues/staff", headers=h).json()
        self.assertTrue(all(i["has_photo"] for i in staff)); self.assertTrue(all("image_data" not in i for i in staff))

    def test_photos_endpoint_returns_one_reports_photos(self):
        token = self.admin_token(); h = {"Authorization": "Bearer " + token}
        issue = self.report(image_data=PNG)
        r = self.client.get(f"/issues/{issue['id']}/photos", headers=h)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json(), {"image_data": PNG, "resolution_image": None})
        self.assertIn(self.client.get(f"/issues/{issue['id']}/photos").status_code, (401, 403))
        self.assertEqual(self.client.get("/issues/999999/photos", headers=h).status_code, 404)

    def test_new_report_keeps_a_photo_fingerprint_for_duplicate_checks(self):
        import io
        from PIL import Image
        buf = io.BytesIO(); Image.new("RGB", (40, 40), (30, 120, 200)).save(buf, "PNG")
        real = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()
        first = self.report(title="Water on floor", description="Water pooling near the stairs", image_data=real)
        token = self.admin_token(); h = {"Authorization": "Bearer " + token}
        staff = {i["id"]: i for i in self.client.get("/issues/staff", headers=h).json()}
        self.assertTrue(staff[first["id"]]["ai_analysis"].get("image_vec"))
        # the duplicate check for a second report reads no stored photos
        statements = self.queries_during(lambda: self.report(title="Water on floor", description="Water pooling near the stairs", image_data=real))
        self.assertEqual(self.loads_photo(statements), [])
