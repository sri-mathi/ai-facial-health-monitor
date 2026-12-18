"""
Single-command consolidated evaluation runner:
  python3 research/evaluation/run_all.py
"""

from __future__ import annotations

from pathlib import Path
import sys

EVAL_DIR = Path(__file__).resolve().parent
RESEARCH_DIR = EVAL_DIR.parent
DATASETS_DIR = RESEARCH_DIR / "datasets"
REPORTS_DIR = RESEARCH_DIR / "reports"

sys.path.append(str(EVAL_DIR))
from bp_evaluator import evaluate_bp
from cholesterol_evaluator import evaluate_cholesterol
from dataset_validator import validate_all_datasets
from generate_report import write_consolidated_reports
from glucose_evaluator import evaluate_glucose
from hr_evaluator import evaluate_heart_rate
from visualizations import save_scatter_svg


def main() -> None:
    validation = validate_all_datasets(DATASETS_DIR)
    hr = evaluate_heart_rate(DATASETS_DIR)
    bp = evaluate_bp()
    glucose = evaluate_glucose(DATASETS_DIR)
    cholesterol = evaluate_cholesterol()

    best_model = glucose.get("best_model")
    if best_model and glucose.get("models"):
        pts = glucose["models"][best_model].get("pred_vs_actual_sample", [])
        save_scatter_svg(
            pts,
            REPORTS_DIR / "plots" / "glucose_nir_pred_vs_actual.svg",
            f"Aqueous Glucose NIR ({best_model.upper()} • Calibration->Validation)",
            "Actual Glucose (mg/dL)",
            "Predicted Glucose (mg/dL)",
        )

    write_consolidated_reports(REPORTS_DIR, validation, hr, bp, glucose, cholesterol)
    print(f"Consolidated validation reports generated under {REPORTS_DIR}")


if __name__ == "__main__":
    main()

