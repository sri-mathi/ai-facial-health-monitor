import unittest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend.main import app, load_safe_report


class TestResearchApi(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_health(self) -> None:
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["reports_available"], 4)

    def test_validation_report(self) -> None:
        resp = self.client.get("/api/validation-report")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("modules", data)
        self.assertEqual(
            data["clinical_status_notes"]["blood_pressure"],
            "Pending independent BP reference validation.",
        )
        self.assertEqual(
            data["clinical_status_notes"]["cholesterol"],
            "Pending suitable reference dataset and independent laboratory validation.",
        )

    def test_datasets_status(self) -> None:
        resp = self.client.get("/api/datasets/status")
        self.assertEqual(resp.status_code, 200)
        datasets = resp.json()["datasets"]
        self.assertIn("ubfc_rppg", datasets)
        self.assertIn("pure", datasets)
        self.assertIn("aqueous_nir_glucose", datasets)
        self.assertEqual(datasets["aqueous_nir_glucose"]["status"], "valid")

    def test_heart_rate_validation(self) -> None:
        resp = self.client.get("/api/validation/heart-rate")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["module"], "Heart Rate")
        self.assertFalse(data["metrics_available"])

    def test_glucose_validation(self) -> None:
        resp = self.client.get("/api/validation/glucose")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["module"], "Blood Glucose")
        self.assertEqual(data["best_model"], "svr_rbf")
        self.assertEqual(data["best_metrics_mg_dl"]["mae"], 206.631)
        self.assertIn("official_calibration_to_validation_reproduction", data)

    def test_blocks_arbitrary_file_access(self) -> None:
        with self.assertRaises(HTTPException) as ctx:
            load_safe_report("../../frontend/.env.local")
        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()

