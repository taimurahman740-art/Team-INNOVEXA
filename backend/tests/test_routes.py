"""API regression tests using an isolated in-memory SQLite database."""
import os
import unittest
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.database import Base, get_db
from app.routes import router

class IssueApiTests(unittest.TestCase):
    def setUp(self):
        self.engine=create_engine("sqlite://",connect_args={"check_same_thread":False},poolclass=StaticPool)
        self.Session=sessionmaker(bind=self.engine,autoflush=False,autocommit=False)
        Base.metadata.create_all(bind=self.engine)
        def override_get_db():
            db=self.Session()
            try: yield db
            finally: db.close()
        app=FastAPI();app.include_router(router);app.dependency_overrides[get_db]=override_get_db
        self.client=TestClient(app)
        self.env=patch.dict(os.environ,{"STAFF_TOKEN_SECRET":"test-secret-value-with-at-least-32-characters","STAFF_BOOTSTRAP_KEY":"test-bootstrap-key"})
        self.env.start()
    def tearDown(self):
        self.env.stop();self.client.close();Base.metadata.drop_all(bind=self.engine);self.engine.dispose()
    def payload(self,**overrides):
        data={"title":"Broken classroom light","description":"The ceiling light does not turn on.","location":"Engineering Building Room 201","category":"Other"}
        data.update(overrides);return data
    def admin(self):
        r=self.client.post("/issues/staff/bootstrap",json={"bootstrap_key":"test-bootstrap-key","email":"admin@campus.test","full_name":"Campus Admin","password":"secure-admin-password","department":"Campus Administration"})
        self.assertEqual(r.status_code,201,r.text);return r.json()
    def add_staff(self,token,email="tech@campus.test",department="Electrical Maintenance"):
        r=self.client.post("/issues/staff/users",headers={"Authorization":"Bearer "+token},json={"email":email,"full_name":"Campus Technician","password":"secure-staff-password","department":department,"role":"staff"})
        self.assertEqual(r.status_code,201,r.text);return r.json()
    def test_public_submission_and_tracking_code(self):
        r=self.client.post("/issues",json=self.payload());self.assertEqual(r.status_code,201)
        issue=r.json();self.assertTrue(issue["tracking_code"].startswith("INX-"))
        tracked=self.client.get("/issues/track/"+issue["tracking_code"])
        self.assertEqual(tracked.status_code,200);self.assertEqual(tracked.json()["status"],"Submitted")
        self.assertNotIn("description",tracked.json());self.assertNotIn("location",tracked.json())
    def test_first_admin_bootstrap_is_one_time_and_password_login_works(self):
        created=self.admin();self.assertEqual(created["user"]["role"],"admin")
        duplicate=self.client.post("/issues/staff/bootstrap",json={"bootstrap_key":"test-bootstrap-key","email":"other@campus.test","full_name":"Other Admin","password":"another-secure-password"})
        self.assertEqual(duplicate.status_code,409)
        login=self.client.post("/issues/staff/login",json={"email":"ADMIN@campus.test","password":"secure-admin-password"})
        self.assertEqual(login.status_code,200);self.assertNotIn("password_hash",login.json()["user"])
    def test_bad_bootstrap_key_and_password_are_rejected(self):
        bad=self.client.post("/issues/staff/bootstrap",json={"bootstrap_key":"bad","email":"admin@campus.test","full_name":"Campus Admin","password":"secure-admin-password"})
        self.assertEqual(bad.status_code,401);self.admin()
        bad_login=self.client.post("/issues/staff/login",json={"email":"admin@campus.test","password":"wrong-password"})
        self.assertEqual(bad_login.status_code,401)
    def test_department_scoped_access_and_admin_assignment(self):
        admin_token=self.admin()["access_token"];staff=self.add_staff(admin_token)
        issue=self.client.post("/issues",json=self.payload(category="Electrical")).json()
        assigned=self.client.patch(f"/issues/{issue['id']}/assignment",headers={"Authorization":"Bearer "+admin_token},json={"staff_user_id":staff["id"]})
        self.assertEqual(assigned.status_code,200);self.assertEqual(assigned.json()["assigned_staff_id"],staff["id"])
        login=self.client.post("/issues/staff/login",json={"email":"tech@campus.test","password":"secure-staff-password"}).json()
        token=login["access_token"];tasks=self.client.get("/issues/staff",headers={"Authorization":"Bearer "+token})
        self.assertEqual([x["id"] for x in tasks.json()],[issue["id"]])
        changed=self.client.patch(f"/issues/{issue['id']}/status",headers={"Authorization":"Bearer "+token},json={"status":"In Progress"})
        self.assertEqual(changed.status_code,200);self.assertEqual(changed.json()["status"],"In Progress")
        history=self.client.get(f"/issues/{issue['id']}/history",headers={"Authorization":"Bearer "+token})
        self.assertEqual(history.json()[-1]["changed_by"],"tech@campus.test")
    def test_staff_cannot_work_on_another_staff_assignment_or_department(self):
        admin_token=self.admin()["access_token"];first=self.add_staff(admin_token,"one@campus.test");second=self.add_staff(admin_token,"two@campus.test")
        issue=self.client.post("/issues",json=self.payload(category="Electrical")).json()
        unassigned=self.client.post("/issues",json=self.payload(title="Unassigned electrical socket",category="Electrical")).json()
        self.client.patch(f"/issues/{issue['id']}/assignment",headers={"Authorization":"Bearer "+admin_token},json={"staff_user_id":second["id"]})
        token=self.client.post("/issues/staff/login",json={"email":"one@campus.test","password":"secure-staff-password"}).json()["access_token"]
        denied=self.client.patch(f"/issues/{issue['id']}/status",headers={"Authorization":"Bearer "+token},json={"status":"In Progress"})
        self.assertEqual(denied.status_code,403)
        hidden=self.client.get("/issues/staff",headers={"Authorization":"Bearer "+token})
        self.assertEqual([item["id"] for item in hidden.json()],[unassigned["id"]])
        history_denied=self.client.get(f"/issues/{issue['id']}/history",headers={"Authorization":"Bearer "+token})
        self.assertEqual(history_denied.status_code,403)
        plumber=self.add_staff(admin_token,"plumber@campus.test","Plumbing Maintenance")
        wrong_department=self.client.patch(f"/issues/{issue['id']}/assignment",headers={"Authorization":"Bearer "+admin_token},json={"staff_user_id":plumber["id"]})
        self.assertEqual(wrong_department.status_code,422)
        plumber_token=self.client.post("/issues/staff/login",json={"email":"plumber@campus.test","password":"secure-staff-password"}).json()["access_token"]
        cross=self.client.patch(f"/issues/{issue['id']}/status",headers={"Authorization":"Bearer "+plumber_token},json={"status":"Resolved"})
        self.assertEqual(cross.status_code,403)
        plumber_tasks=self.client.get("/issues/staff",headers={"Authorization":"Bearer "+plumber_token})
        self.assertEqual(plumber_tasks.json(),[])
    def test_only_admin_can_manage_staff_accounts(self):
        admin_token=self.admin()["access_token"];self.add_staff(admin_token)
        token=self.client.post("/issues/staff/login",json={"email":"tech@campus.test","password":"secure-staff-password"}).json()["access_token"]
        denied=self.client.get("/issues/staff/users",headers={"Authorization":"Bearer "+token})
        self.assertEqual(denied.status_code,403)
        self.assertEqual(self.client.get("/issues/staff").status_code,401)
    def test_public_overview_hides_private_fields(self):
        self.client.post("/issues",json=self.payload());item=self.client.get("/issues").json()[0]
        self.assertNotIn("description",item);self.assertNotIn("location",item);self.assertNotIn("image_data",item)
    def test_image_classification_validation_and_provider_error(self):
        invalid=self.client.post("/issues",json=self.payload(image_data="not-an-image"));self.assertEqual(invalid.status_code,422)
        with patch.dict(os.environ,{"HF_TOKEN":"","GEMINI_API_KEY":""}):
            response=self.client.post("/issues/image-classification",json={"image_data":"data:image/png;base64,iVBORw0KGgo="})
        self.assertEqual(response.status_code,503)
    def test_high_risk_report_cannot_be_downgraded(self):
        r=self.client.post("/issues",json=self.payload(title="Water near electrical outlet",description="Water is dripping beside a live power outlet.",priority="Low"))
        self.assertEqual(r.status_code,201);self.assertEqual(r.json()["risk_level"],"High");self.assertEqual(r.json()["priority"],"High")
    def test_routine_report_can_keep_submitted_priority(self):
        r=self.client.post("/issues",json=self.payload(title="Broken classroom chair",description="One chair leg is damaged and needs repair.",priority="Low"))
        self.assertEqual(r.status_code,201);self.assertEqual(r.json()["priority"],"Low")


    def test_image_classification_rejects_invalid_image_before_provider_call(self):
        with patch.dict(os.environ, {"HF_TOKEN": "test-token", "GEMINI_API_KEY": ""}):
            with patch("app.routes.analyse_photo") as classify:
                response = self.client.post(
                    "/issues/image-classification",
                    json={"image_data": "data:image/png;base64,not-a-real-png"},
                )
        self.assertEqual(response.status_code, 422)
        classify.assert_not_called()

    def test_image_classification_passes_image_and_type(self):
        image_data = "data:image/png;base64,iVBORw0KGgo="
        with patch.dict(os.environ, {"HF_TOKEN": "test-token", "GEMINI_API_KEY": ""}):
            with patch(
                "app.routes.analyse_photo",
                return_value={"category": "Electrical", "score": 0.91, "model": "custom/test-model"},
            ) as classify:
                response = self.client.post(
                    "/issues/image-classification",
                    json={"image_data": image_data},
                )
        self.assertEqual(response.status_code, 200)
        classify.assert_called_once_with(bytes.fromhex("89504e470d0a1a0a"), "test-token", "image/png", gemini_key="")

    def test_image_provider_failure_returns_safe_fallback_message(self):
        secret = "hf-test-secret-must-not-leak"
        with patch.dict(os.environ, {"HF_TOKEN": secret}):
            with patch(
                "app.routes.analyse_photo",
                side_effect=RuntimeError(f"provider failed with token {secret}"),
            ):
                response = self.client.post(
                    "/issues/image-classification",
                    json={"image_data": "data:image/png;base64,iVBORw0KGgo="},
                )
        self.assertEqual(response.status_code, 502)
        self.assertIn("choose a category manually", response.json()["detail"])
        self.assertNotIn(secret, response.text)

    def test_gemini_key_alone_enables_photo_analysis_and_is_hidden_in_logs(self):
        secret = "AIza-test-secret"
        with patch.dict(os.environ, {"HF_TOKEN": "", "GEMINI_API_KEY": secret}):
            with patch("app.routes.analyse_photo", side_effect=RuntimeError(f"bad key {secret}")) as classify:
                with self.assertLogs("app.routes", level="WARNING") as logs:
                    response = self.client.post("/issues/image-classification", json={"image_data": "data:image/png;base64,iVBORw0KGgo="})
        self.assertEqual(response.status_code, 502)
        self.assertEqual(classify.call_args.kwargs["gemini_key"], secret)
        self.assertFalse(any(secret in line for line in logs.output))

    def test_image_provider_failure_log_hides_token(self):
        secret = "hf-test-secret-must-not-leak"
        with patch.dict(os.environ, {"HF_TOKEN": secret}):
            with patch("app.routes.analyse_photo", side_effect=RuntimeError(f"bad token {secret}")):
                with self.assertLogs("app.routes", level="WARNING") as logs:
                    self.client.post("/issues/image-classification", json={"image_data": "data:image/png;base64,iVBORw0KGgo="})
        self.assertTrue(any("Image recognition failed" in line for line in logs.output))
        self.assertFalse(any(secret in line for line in logs.output))

    PNG = "data:image/png;base64,iVBORw0KGgo="

    def analysis(self, **overrides):
        data = {"category": "HVAC", "score": 0.82, "category_scores": {"HVAC": 0.82, "Facility": 0.1, "Other": 0.08},
                "hazard": None, "needs_more_info": False, "suggested_title": "Heating or air-conditioning problem",
                "suggested_description": "Photo report. The image appears to show a HVAC issue (82% match).", "model": "test/clip"}
        data.update(overrides); return data

    def test_image_only_report_uses_photo_suggestion(self):
        r = self.client.post("/issues", json={"location": "Library 2F", "building": "Library", "image_data": self.PNG, "image_analysis": self.analysis()})
        self.assertEqual(r.status_code, 201, r.text)
        body = r.json()
        self.assertEqual(body["title"], "Heating or air-conditioning problem")
        self.assertEqual(body["category"], "HVAC")
        self.assertEqual(body["department"], "HVAC Maintenance")
        self.assertEqual(body["building"], "Library")
        self.assertTrue(body["ai_analysis"]["image_only"])
        self.assertEqual(body["ai_analysis"]["category_source"], "image")

    def test_image_only_report_asks_for_text_when_photo_is_unclear(self):
        r = self.client.post("/issues", json={"location": "Library 2F", "image_data": self.PNG, "image_analysis": self.analysis(needs_more_info=True, suggested_title=None)})
        self.assertEqual(r.status_code, 422)
        self.assertIn("add a short title and description", r.json()["detail"])

    def test_image_only_report_without_analysis_is_rejected(self):
        r = self.client.post("/issues", json={"location": "Library 2F", "image_data": self.PNG})
        self.assertEqual(r.status_code, 422)

    def test_report_without_photo_still_requires_text(self):
        r = self.client.post("/issues", json={"location": "Library 2F", "title": "", "description": ""})
        self.assertEqual(r.status_code, 422)

    def test_photo_hazard_raises_risk_and_priority(self):
        hazard = {"key": "exposed_wiring", "label": "Exposed electrical wiring", "score": 0.8, "risk_points": 5}
        r = self.client.post("/issues", json=self.payload(title="Wall socket", description="Please check this socket.", priority="Low", image_data=self.PNG, image_analysis=self.analysis(category="Electrical", category_scores={"Electrical": 0.9}, hazard=hazard)))
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(r.json()["risk_level"], "High")
        self.assertEqual(r.json()["priority"], "High")
        self.assertTrue(any("staff must confirm" in reason for reason in r.json()["risk_reasons"]))

    def test_photo_and_text_are_combined(self):
        r = self.client.post("/issues", json=self.payload(title="Classroom problem", description="Something is wrong in this classroom.", image_data=self.PNG, image_analysis=self.analysis(category="IT", score=0.9, category_scores={"IT": 0.9, "Other": 0.1})))
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(r.json()["ai_analysis"]["category_source"], "image+text")
        self.assertEqual(r.json()["department"], "IT Infrastructure")

    def test_reporter_category_choice_is_kept(self):
        r = self.client.post("/issues", json=self.payload(category="Plumbing", image_data=self.PNG, image_analysis=self.analysis()))
        self.assertEqual(r.json()["category"], "Plumbing")
        self.assertEqual(r.json()["ai_analysis"]["category_source"], "user")

    def test_response_time_analytics_requires_admin(self):
        self.assertEqual(self.client.get("/issues/analytics/response-times").status_code, 401)

    def staff_session(self):
        r=self.client.post("/issues/staff/bootstrap",json={"bootstrap_key":"test-bootstrap-key","email":"admin@campus.test","full_name":"Campus Admin","password":"secure-admin-password","department":"Campus Administration"})
        return {"Authorization":f"Bearer {r.json()['access_token']}"}

    def test_equipment_is_saved(self):
        r = self.client.post("/issues", json=self.payload(equipment="Projector"))
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(r.json()["equipment"], "Projector")

    def test_resolution_note_is_saved_with_status(self):
        headers = self.staff_session()
        issue = self.client.post("/issues", json=self.payload()).json()
        r = self.client.patch(f"/issues/{issue['id']}/status", json={"status": "Resolved", "resolution_note": "Replaced the ballast."}, headers=headers)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["resolution_note"], "Replaced the ballast.")
        self.assertEqual(r.json()["status"], "Resolved")

    def test_priority_prediction_is_stored_with_report(self):
        r = self.client.post("/issues", json=self.payload(title="Blocked sink", description="The sink is blocked and water drains slowly.", location="Library restroom"))
        self.assertEqual(r.status_code, 201, r.text)
        p = r.json()["ai_analysis"]["priority"]
        self.assertEqual(p["final"], r.json()["priority"])
        self.assertIn(p["method"], {"random_forest", "rules"})
        self.assertIn("rule_priority", p)

    def test_possible_duplicate_is_flagged_not_rejected_and_can_be_reviewed(self):
        first = self.client.post("/issues", json=self.payload(title="Water leaking from ceiling", description="Water is dripping from the ceiling in the library third floor", location="Library, Floor 3", building="Library", category="Plumbing")).json()
        second = self.client.post("/issues", json=self.payload(title="Ceiling leak", description="Water drips from the ceiling near the library stairs on floor 3", location="Library, Floor 3", building="Library", category="Plumbing"))
        self.assertEqual(second.status_code, 201, second.text)
        matches = second.json()["ai_analysis"]["duplicates"]["matches"]
        self.assertEqual(matches[0]["issue_id"], first["id"])
        headers = self.staff_session()
        r = self.client.patch(f"/issues/{second.json()['id']}/duplicate-review", json={"decision": "duplicate", "duplicate_of": first["id"]}, headers=headers)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["ai_analysis"]["duplicates"]["review"]["duplicate_of"], first["id"])
        self.assertEqual(r.json()["status"], "Submitted")  # nothing is closed automatically

    def test_duplicate_review_requires_staff(self):
        issue = self.client.post("/issues", json=self.payload()).json()
        self.assertEqual(self.client.patch(f"/issues/{issue['id']}/duplicate-review", json={"decision": "not_duplicate"}).status_code, 401)

    def backdate(self, issue_id, hours):
        from datetime import datetime, timedelta, timezone
        from app.models import Issue
        with self.Session() as db:
            row = db.get(Issue, issue_id); row.created_at = datetime.now(timezone.utc) - timedelta(hours=hours); db.commit()

    def test_overdue_high_priority_report_is_escalated_once_and_can_be_acknowledged(self):
        headers = self.staff_session()
        issue = self.client.post("/issues", json=self.payload(title="Exposed wire", description="Exposed electrical wire sparking near the door")).json()
        self.assertEqual(issue["priority"], "High")
        self.backdate(issue["id"], 5)
        self.assertEqual(self.client.post("/issues/escalations/check", headers=headers).json()["created"], 1)
        self.assertEqual(self.client.post("/issues/escalations/check", headers=headers).json()["created"], 0)
        rows = self.client.get("/issues/escalations", headers=headers).json()
        self.assertEqual((rows[0]["issue_id"], rows[0]["kind"]), (issue["id"], "start"))
        ack = self.client.post(f"/issues/escalations/{rows[0]['id']}/acknowledge", headers=headers)
        self.assertEqual(ack.status_code, 200, ack.text)
        self.assertIsNotNone(ack.json()["acknowledged_at"])
        self.assertEqual(self.client.get(f"/issues/track/{issue['tracking_code']}").json()["status"], "Submitted")  # status unchanged

    def test_response_targets_can_be_changed_by_admin_and_are_validated(self):
        headers = self.staff_session()
        ok = self.client.patch("/issues/response-targets", json={"targets": [{"priority": "Medium", "start_within_minutes": 60, "resolve_within_minutes": 600, "auto_escalate": True}]}, headers=headers)
        self.assertEqual(ok.status_code, 200, ok.text)
        medium = [t for t in ok.json() if t["priority"] == "Medium"][0]
        self.assertEqual((medium["start_within_minutes"], medium["auto_escalate"]), (60, True))
        bad = self.client.patch("/issues/response-targets", json={"targets": [{"priority": "High", "start_within_minutes": 600, "resolve_within_minutes": 60, "auto_escalate": True}]}, headers=headers)
        self.assertEqual(bad.status_code, 422)

    def test_staff_can_move_a_misrouted_report_to_the_right_department(self):
        admin_token=self.admin()["access_token"];electrician=self.add_staff(admin_token)
        plumber=self.add_staff(admin_token,email="plumber@campus.test",department="Plumbing Maintenance")
        issue=self.client.post("/issues",json=self.payload(title="Water leak",description="Water is leaking under the sink.",category="Electrical")).json()
        self.assertEqual(issue["department"],"Electrical Maintenance")
        self.client.patch(f"/issues/{issue['id']}/assignment",headers={"Authorization":"Bearer "+admin_token},json={"staff_user_id":electrician["id"]})
        e_token=self.client.post("/issues/staff/login",json={"email":"tech@campus.test","password":"secure-staff-password"}).json()["access_token"]
        p_token=self.client.post("/issues/staff/login",json={"email":"plumber@campus.test","password":"secure-staff-password"}).json()["access_token"]
        # Another department cannot move it
        denied=self.client.patch(f"/issues/{issue['id']}/category",headers={"Authorization":"Bearer "+p_token},json={"category":"Plumbing"})
        self.assertEqual(denied.status_code,403)
        # Its current department can
        moved=self.client.patch(f"/issues/{issue['id']}/category",headers={"Authorization":"Bearer "+e_token},json={"category":"Plumbing","reason":"Water leak, not electrical"})
        self.assertEqual(moved.status_code,200,moved.text)
        body=moved.json()
        self.assertEqual((body["category"],body["department"],body["assigned_staff_id"]),("Plumbing","Plumbing Maintenance",None))
        change=body["ai_analysis"]["routing_changes"][-1]
        self.assertEqual((change["from_department"],change["to_department"],change["by"],change["reason"]),("Electrical Maintenance","Plumbing Maintenance","tech@campus.test","Water leak, not electrical"))
        # It now appears for the plumbing team and no longer for electrical
        self.assertIn(issue["id"],[i["id"] for i in self.client.get("/issues/staff",headers={"Authorization":"Bearer "+p_token}).json()])
        self.assertNotIn(issue["id"],[i["id"] for i in self.client.get("/issues/staff",headers={"Authorization":"Bearer "+e_token}).json()])
        # Same category is rejected; admins can move any report
        self.assertEqual(self.client.patch(f"/issues/{issue['id']}/category",headers={"Authorization":"Bearer "+admin_token},json={"category":"Plumbing"}).status_code,422)
        again=self.client.patch(f"/issues/{issue['id']}/category",headers={"Authorization":"Bearer "+admin_token},json={"category":"HVAC"})
        self.assertEqual(again.json()["department"],"HVAC Maintenance")
        self.assertEqual(len(again.json()["ai_analysis"]["routing_changes"]),2)
        self.assertEqual(self.client.patch(f"/issues/{issue['id']}/category",json={"category":"Other"}).status_code,401)

    def test_admin_can_hide_a_test_report_and_show_it_again(self):
        admin_token=self.admin()["access_token"];self.add_staff(admin_token)
        admin={"Authorization":"Bearer "+admin_token}
        junk=self.client.post("/issues",json=self.payload(title="TEST - workflow check",description="Just testing the form.",category="Electrical")).json()
        real=self.client.post("/issues",json=self.payload(category="Electrical")).json()
        staff_token=self.client.post("/issues/staff/login",json={"email":"tech@campus.test","password":"secure-staff-password"}).json()["access_token"]
        # Staff cannot hide reports; signed-out users neither
        self.assertEqual(self.client.patch(f"/issues/{junk['id']}/visibility",headers={"Authorization":"Bearer "+staff_token},json={"hidden":True}).status_code,403)
        self.assertEqual(self.client.patch(f"/issues/{junk['id']}/visibility",json={"hidden":True}).status_code,401)
        hidden=self.client.patch(f"/issues/{junk['id']}/visibility",headers=admin,json={"hidden":True,"reason":"Test report"})
        self.assertEqual(hidden.status_code,200,hidden.text)
        self.assertTrue(hidden.json()["is_hidden"])
        self.assertEqual(hidden.json()["ai_analysis"]["visibility_changes"][-1]["reason"],"Test report")
        public=[i["id"] for i in self.client.get("/issues").json()]
        self.assertNotIn(junk["id"],public);self.assertIn(real["id"],public)
        self.assertNotIn(junk["id"],[i["id"] for i in self.client.get("/issues/staff",headers={"Authorization":"Bearer "+staff_token}).json()])
        self.assertNotIn(junk["id"],[i["id"] for i in self.client.get("/issues/staff",headers=admin).json()])
        self.assertEqual([i["id"] for i in self.client.get("/issues/hidden",headers=admin).json()],[junk["id"]])
        self.assertEqual(self.client.get("/issues/hidden",headers={"Authorization":"Bearer "+staff_token}).status_code,403)
        # The reporter can still track it; nothing was deleted
        self.assertEqual(self.client.get("/issues/track/"+junk["tracking_code"]).status_code,200)
        shown=self.client.patch(f"/issues/{junk['id']}/visibility",headers=admin,json={"hidden":False})
        self.assertFalse(shown.json()["is_hidden"])
        self.assertIn(junk["id"],[i["id"] for i in self.client.get("/issues").json()])
        self.assertEqual(self.client.get("/issues/hidden",headers=admin).json(),[])

    def test_escalation_endpoints_require_staff(self):
        self.assertEqual(self.client.get("/issues/escalations").status_code, 401)
        self.assertEqual(self.client.post("/issues/escalations/check").status_code, 401)

    def test_staff_can_confirm_priority_and_admin_can_retrain(self):
        headers = self.staff_session()
        issue = self.client.post("/issues", json=self.payload(title="Blocked sink", description="The sink is blocked and drains slowly.")).json()
        r = self.client.patch(f"/issues/{issue['id']}/priority", json={"priority": "High"}, headers=headers)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["priority"], "High")
        confirmed = r.json()["ai_analysis"]["priority"]["confirmed"]
        self.assertEqual((confirmed["value"], confirmed["previous"]), ("High", issue["priority"]))
        summary = self.client.post("/issues/priority-model/retrain", headers=headers).json()
        self.assertEqual(summary["confirmed_rows"], 1)
        self.assertTrue(summary["available"])
        self.assertEqual(self.client.get("/issues/priority-model", headers=headers).json()["confirmed_rows"], 1)

    def test_priority_endpoints_require_staff(self):
        issue = self.client.post("/issues", json=self.payload()).json()
        self.assertEqual(self.client.patch(f"/issues/{issue['id']}/priority", json={"priority": "Low"}).status_code, 401)
        self.assertEqual(self.client.post("/issues/priority-model/retrain").status_code, 401)

if __name__=="__main__": unittest.main()
