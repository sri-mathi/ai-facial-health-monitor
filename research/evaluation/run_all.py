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
from visualizations import (
    save_cuvette_spectra_svg,
    save_pca_svg,
    save_residual_svg,
    save_scatter_svg,
)


def main() -> None:
    # Run offline research training/evaluation scripts so a single command regenerates everything
    ml_train_dir = RESEARCH_DIR.parent / "ml-research" / "training"
    sys.path.append(str(ml_train_dir))
    import train_ptt_ppg_bp
    import train_aqueous_nir_glucose

    train_ptt_ppg_bp.main()
    train_aqueous_nir_glucose.main()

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
            f"Aqueous Glucose NIR ({best_model.upper()} • Leave-One-Cuvette-Out CV)",
            "Actual Glucose (mg/dL)",
            "Predicted Glucose (mg/dL)",
        )
        save_residual_svg(
            pts,
            REPORTS_DIR / "plots" / "glucose_nir_residuals.svg",
            f"Aqueous Glucose NIR Residuals ({best_model.upper()})",
            "Actual Glucose (mg/dL)",
        )
    deep = glucose.get("deep_investigation") or {}
    if deep.get("pca_points"):
        save_pca_svg(
            deep["pca_points"],
            REPORTS_DIR / "plots" / "glucose_nir_pca.svg",
            "Aqueous Glucose NIR — 2D PCA by Cuvette",
        )
    if deep.get("cuvette_mean_spectra"):
        save_cuvette_spectra_svg(
            deep["cuvette_mean_spectra"],
            REPORTS_DIR / "plots" / "glucose_nir_cuvette_spectra.svg",
            "Aqueous Glucose NIR — Mean Absorbance by Cuvette",
        )

    write_consolidated_reports(REPORTS_DIR, validation, hr, bp, glucose, cholesterol)

    # Sync summary & offline research reports to frontend/data/
    import shutil
    fe_data_dir = RESEARCH_DIR.parent / "frontend" / "data"
    ml_reports_dir = RESEARCH_DIR.parent / "ml-research" / "reports"
    if fe_data_dir.exists():
        for src in (
            REPORTS_DIR / "validation_summary.json",
            ml_reports_dir / "bp_ptt_ppg_evaluation.json",
            ml_reports_dir / "glucose_nir_evaluation.json",
        ):
            if src.exists():
                shutil.copy2(src, fe_data_dir / src.name)

    print(f"Consolidated validation reports generated under {REPORTS_DIR}")


if __name__ == "__main__":
    main()

