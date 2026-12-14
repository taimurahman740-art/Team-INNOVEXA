"""Readiness endpoint and startup identifier tests."""
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app import main
from app.models import generate_tracking_code


class HealthEndpointTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)

    def tearDown(self):
        self.client.close()

    def test_health_answers_without_touching_the_database(self):
        # Monitors call /health every few minutes; it must not keep the database awake.
        with patch.object(main.engine, "connect", side_effect=AssertionError("database touched")) as connect:
            response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})
        connect.assert_not_called()

    def test_health_db_confirms_database_connection(self):
        with patch.object(main.engine, "connect") as connect:
            response = self.client.get("/health/db")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "database": "connected"})
        connect.assert_called_once_with()

    def test_health_db_returns_503_when_database_is_unavailable(self):
        with patch.object(main.engine, "connect", side_effect=SQLAlchemyError("database offline")):
            response = self.client.get("/health/db")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["detail"], "Database unavailable")

    def test_generated_tracking_codes_fit_database_column(self):
        for _ in range(100):
            code = generate_tracking_code()
            self.assertTrue(code.startswith("INX-"))
            self.assertEqual(len(code), 32)


if __name__ == "__main__":
    unittest.main()
