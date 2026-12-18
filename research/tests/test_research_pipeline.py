"""Unit tests for Phase 13 research evaluation & artifact export."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from sklearn.dummy import DummyRegressor
from sklearn.pipeline import Pipeline

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.append(str(ROOT_DIR / "research" / "evaluation"))
sys.path.append(str(ROOT_DIR / "ml-research" / "training"))

from bp_evaluator import evaluate_bp
from cholesterol_evaluator import evaluate_cholesterol
import export_models
from hr_evaluator import benchmark_hr_predictions
from metrics import compute_regression_metrics


class TestResearchPipeline(unittest.TestCase):
    def test_regression_metrics_includes_quantiles(self) -> None:
        yt = np.array([10.0, 20.0, 30.0, 40.0])
        yp = np.array([12.0, 18.0, 35.0, 30.0])
        m = compute_regression_metrics(yt, yp)
        for key in ("mae", "rmse", "r2", "median_ae", "p90_ae", "p95_ae"):
            self.assertIn(key, m)
        self.assertGreaterEqual(m["rmse"], m["mae"])

    def test_hr_benchmark_reports_per_algorithm_and_sqi_bands(self) -> None:
        yt = np.array([65.0, 72.0, 80.0, 90.0])
        preds = {
            "POS": np.array([66.0, 71.0, 81.0, 89.0]),
            "CHROM": np.array([64.0, 73.0, 79.0, 91.0]),
            "ICA": np.array([70.0, 75.0, 85.0, 96.0]),
        }
        sqi = np.array([75.0, 62.0, 48.0, 20.0])
        res = benchmark_hr_predictions(yt, preds, sqi_scores=sqi)
        self.assertIn("POS", res)
        self.assertIn("CHROM", res)
        self.assertIn("ICA", res)
        self.assertIn("by_sqi_band", res["POS"])

    def test_export_blocks_failed_evaluation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            orig_dir = export_models.MODELS_DIR
            export_models.MODELS_DIR = Path(tmp)
            try:
                pipe = Pipeline([("reg", DummyRegressor())]).fit(np.zeros((4, 2)), np.zeros(4))
                out = export_models.export_validated_model(
                    module="blood_pressure",
                    model_name="blocked",
                    pipeline=pipe,
                    feature_schema={},
                    dataset_metadata={},
                    training_config={},
                    evaluation_metrics={},
                    validation_split={},
                    passed_evaluation=False,
                )
                self.assertIsNone(out)
                self.assertFalse((Path(tmp) / "blood_pressure" / "blocked.joblib").exists())
            finally:
                export_models.MODELS_DIR = orig_dir

    def test_bp_and_cholesterol_do_not_fabricate_clinical_metrics(self) -> None:
        bp = evaluate_bp()
        chol = evaluate_cholesterol()
        self.assertFalse(bp["metrics_available"])
        self.assertIsNone(bp["mae"])
        self.assertFalse(chol["metrics_available"])
        self.assertIn("dataset_readiness", chol)


if __name__ == "__main__":
    unittest.main()

