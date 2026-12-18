"""
Phase 8B — Offline NIR Spectroscopy Glucose regression on DataverseNO
'Aqueous glucose measured by NIR spectroscopy' (doi:10.18710/NSHFAK).

IMPORTANT: NIR spectroscopy is a completely different modality from RGB webcams.
Models trained here are NOT transferred to the RGB webcam pipeline.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cross_decomposition import PLSRegression
from sklearn.decomposition import PCA
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

sys.path.append(str(Path(__file__).resolve().parents[1]))
from preprocessing.spectral_features import preprocess_optical_spectra

DATA_FILE = (
    Path(__file__).resolve().parents[1]
    / "datasets"
    / "glucose"
    / "aqueous_nir"
    / "ValidationData.txt"
)
REPORTS_DIR = Path(__file__).resolve().parents[1] / "reports"


def main() -> None:
    if not DATA_FILE.exists():
        print(f"[INFO] Missing {DATA_FILE}")
        return

    # 9 metadata cols + 4200 NIR wavelength columns (UTF-16 encoded with header row)
    df = pd.read_csv(DATA_FILE, sep="\t", header=0, encoding="utf-16")
    y_mM = pd.to_numeric(df.iloc[:, 0], errors="raise").to_numpy(dtype=float)
    y_mg_dl = y_mM * 18.0182
    mixture_groups = df.iloc[:, 6].to_numpy()  # Kuvette ID (3 unique cuvettes)
    X_raw = df.iloc[:, 9:].to_numpy(dtype=float)

    # Subsample wavelengths cleanly (every 10th bin -> 420 spectral channels) after SNV + SavGol
    X_proc = preprocess_optical_spectra(X_raw, window_length=15, polyorder=2, deriv=1)[:, ::10]

    splitter = GroupShuffleSplit(n_splits=1, test_size=1, random_state=42)
    train_idx, test_idx = next(splitter.split(X_proc, y_mg_dl, groups=mixture_groups))

    X_train, X_test = X_proc[train_idx], X_proc[test_idx]
    y_train, y_test = y_mg_dl[train_idx], y_mg_dl[test_idx]

    models = {
        "plsr": PLSRegression(n_components=8),
        "svr_rbf": make_pipeline(StandardScaler(), PCA(n_components=20), SVR(kernel="rbf", C=50.0)),
        "random_forest": make_pipeline(PCA(n_components=20), RandomForestRegressor(n_estimators=100, random_state=42)),
    }

    results = {}
    for name, model in models.items():
        model.fit(X_train, y_train)
        preds = np.asarray(model.predict(X_test)).ravel()
        results[name] = {
            "mae_mg_dl": round(float(mean_absolute_error(y_test, preds)), 2),
            "rmse_mg_dl": round(float(np.sqrt(mean_squared_error(y_test, preds))), 2),
            "r2": round(float(r2_score(y_test, preds)), 3),
            "pred_vs_actual": [
                {"actual": round(float(yt), 1), "predicted": round(float(yp), 1)}
                for yt, yp in zip(y_test[:40], preds[:40])
            ],
        }

    report = {
        "dataset": "DataverseNO Aqueous Glucose NIR Spectroscopy (doi:10.18710/NSHFAK)",
        "modality": "NIR Absorption Spectroscopy (XDS Rapid Content Analyzer) — NOT RGB webcam",
        "total_samples": int(len(df)),
        "train_samples": int(len(train_idx)),
        "test_samples": int(len(test_idx)),
        "unit": "mg/dL (converted from mM * 18.0182)",
        "models": results,
    }

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = REPORTS_DIR / "glucose_nir_evaluation.json"
    out_path.write_text(json.dumps(report, indent=2))
    print(f"Saved Glucose NIR evaluation report to {out_path}")


if __name__ == "__main__":
    main()
