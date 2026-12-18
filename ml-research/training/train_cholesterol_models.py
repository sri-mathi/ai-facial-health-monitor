"""
Regression pipeline for experimental Total, LDL, and HDL cholesterol modeling
from optical spectroscopy (NIR / Raman / diffuse reflectance) + lab lipid labels.

Keeps Total Cholesterol, LDL, and HDL strictly separate.
Skips cleanly if no real spectral dataset CSV is present in ml-research/datasets/.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cross_decomposition import PLSRegression
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

sys.path.append(str(Path(__file__).resolve().parents[1]))
from preprocessing.spectral_features import preprocess_optical_spectra

try:
    from xgboost import XGBRegressor
except ImportError:  # pragma: no cover
    XGBRegressor = None


DATASET_PATH = Path(__file__).resolve().parents[1] / "datasets" / "cholesterol" / "cholesterol_spectra.csv"
MODELS_DIR = Path(__file__).resolve().parents[1] / "models" / "cholesterol"
LIPID_TARGETS = ("total_cholesterol", "ldl_cholesterol", "hdl_cholesterol")


def build_regressors() -> dict[str, object]:
    models: dict[str, object] = {
        "plsr": PLSRegression(n_components=8),
        "svr": SVR(kernel="rbf", C=10.0),
        "random_forest": RandomForestRegressor(n_estimators=200, random_state=42),
    }
    if XGBRegressor is not None:
        models["xgboost"] = XGBRegressor(
            n_estimators=200, learning_rate=0.05, random_state=42
        )
    return models


def main() -> None:
    if not DATASET_PATH.exists():
        print(
            f"[INFO] No optical spectroscopy + lipid dataset found at {DATASET_PATH}.\n"
            "Training skipped. Ordinary RGB webcam video cannot measure cholesterol; "
            "requires NIR/Raman/diffuse reflectance spectra paired with lab lipid panels."
        )
        return

    df = pd.read_csv(DATASET_PATH)
    if "subject_id" not in df.columns:
        raise ValueError("Dataset must include 'subject_id' for subject-independent splits.")

    available_targets = [t for t in LIPID_TARGETS if t in df.columns]
    if not available_targets:
        raise ValueError(f"Dataset must contain at least one of: {LIPID_TARGETS}")

    excluded = {"subject_id", *LIPID_TARGETS}
    spectral_cols = [c for c in df.columns if c not in excluded]
    X_raw = df[spectral_cols].to_numpy(dtype=float)
    X_proc = preprocess_optical_spectra(X_raw)
    groups = df["subject_id"].to_numpy()

    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(splitter.split(X_proc, groups=groups))

    scaler = StandardScaler()
    X_train = scaler.fit_transform(X_proc[train_idx])
    X_test = scaler.transform(X_proc[test_idx])

    report: dict[str, dict[str, dict[str, float]]] = {}
    for target in available_targets:
        y = df[target].to_numpy(dtype=float)
        y_train, y_test = y[train_idx], y[test_idx]
        report[target] = {}

        for name, model in build_regressors().items():
            model.fit(X_train, y_train)
            preds = np.asarray(model.predict(X_test)).ravel()
            err = preds - y_test
            report[target][name] = {
                "mae_mg_dl": round(float(np.mean(np.abs(err))), 3),
                "rmse_mg_dl": round(float(np.sqrt(np.mean(err**2))), 3),
            }

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = MODELS_DIR / "cholesterol_evaluation_report.json"
    out_path.write_text(json.dumps(report, indent=2))
    print(f"Saved cholesterol evaluation report to {out_path}")


if __name__ == "__main__":
    main()

