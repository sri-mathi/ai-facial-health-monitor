"""
Phase 13.1 & 13.5 — Offline NIR Spectroscopy Glucose regression on DataverseNO
'Aqueous glucose measured by NIR spectroscopy' (doi:10.18710/NSHFAK).

Uses CalibrationData.txt + ValidationData.txt with Leave-One-Cuvette-Out
grouped CV to prevent cuvette leakage, delegates evaluation to
research/evaluation/glucose_evaluator.py, and exports the validated
offline NIR PLSR pipeline under ml-research/models/glucose/ (NOT for RGB webcam).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from sklearn.cross_decomposition import PLSRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.append(str(ROOT_DIR / "research" / "evaluation"))
sys.path.append(str(Path(__file__).resolve().parent))
from dataset_loader import load_aqueous_nir_split
from export_models import export_validated_model
from glucose_evaluator import evaluate_glucose, preprocess_nir

DATASETS_DIR = ROOT_DIR / "research" / "datasets"
REPORTS_DIR = Path(__file__).resolve().parents[1] / "reports"


def main() -> None:
    report = evaluate_glucose(DATASETS_DIR)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = REPORTS_DIR / "glucose_nir_evaluation.json"
    out_path.write_text(json.dumps(report, indent=2))
    print(f"Saved Glucose NIR evaluation report to {out_path}")

    best_metrics = report.get("best_metrics_mg_dl") or {}
    r2_val = float(best_metrics.get("r2", -1.0)) if best_metrics else -1.0
    if not report.get("metrics_available") or r2_val < 0.5:
        return

    nir_dir = DATASETS_DIR / "glucose" / "aqueous_nir"
    X_cal_raw, y_cal_mM, _ = load_aqueous_nir_split(nir_dir / "CalibrationData.txt")
    X_val_raw, y_val_mM, _ = load_aqueous_nir_split(nir_dir / "ValidationData.txt")
    X_all = np.vstack([
        preprocess_nir(X_cal_raw.to_numpy(dtype=float)),
        preprocess_nir(X_val_raw.to_numpy(dtype=float)),
    ])
    y_all_mgdl = np.concatenate([
        y_cal_mM.to_numpy(dtype=float) * 18.0182,
        y_val_mM.to_numpy(dtype=float) * 18.0182,
    ])

    best_name = str(report.get("best_model", "plsr_nested"))
    n_comp = 8
    if best_name == "plsr_nested":
        comps = report["models"]["plsr_nested"].get("selected_components_per_fold", [8])
        n_comp = int(np.median(comps))

    pipeline = Pipeline([("scaler", StandardScaler()), ("plsr", PLSRegression(n_components=n_comp))])
    pipeline.fit(X_all, y_all_mgdl)

    exported = export_validated_model(
        module="glucose",
        model_name="plsr_aqueous_nir",
        pipeline=pipeline,
        feature_schema={
            "input_modality": "NIR Absorption Spectroscopy (420 SavGol-1st-deriv SNV bins, NOT RGB webcam)",
            "n_features": int(X_all.shape[1]),
            "target": "aqueous_glucose_mg_dl",
        },
        dataset_metadata={
            "name": report.get("dataset"),
            "total_samples": int(len(y_all_mgdl)),
            "cuvettes": report.get("cuvettes"),
        },
        training_config={"estimator": "PLSRegression", "n_components": n_comp, "scaler": "StandardScaler"},
        evaluation_metrics=best_metrics,
        validation_split={"protocol": report.get("validation_protocol"), "n_folds": 3},
        passed_evaluation=True,
    )
    if exported:
        print(f"Exported validated offline NIR artifact to {exported}")


if __name__ == "__main__":
    main()
