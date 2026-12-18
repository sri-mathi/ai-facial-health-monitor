"""
Aqueous Glucose NIR Spectroscopy evaluator (doi:10.18710/NSHFAK).
Trains on CalibrationData.txt and evaluates on ValidationData.txt
using PLSR, SVR, Random Forest, and Gradient Boosting / XGBoost.
"""

from __future__ import annotations

from pathlib import Path
import sys
import numpy as np
from scipy.signal import savgol_filter
from sklearn.cross_decomposition import PLSRegression
from sklearn.decomposition import PCA
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

EVAL_DIR = Path(__file__).resolve().parent
sys.path.append(str(EVAL_DIR))
from dataset_loader import load_aqueous_nir_split
from metrics import compute_regression_metrics

try:
    from xgboost import XGBRegressor
except ImportError:  # pragma: no cover
    XGBRegressor = None


def preprocess_nir(X: np.ndarray) -> np.ndarray:
    mean = np.mean(X, axis=1, keepdims=True)
    std = np.std(X, axis=1, keepdims=True) + 1e-8
    snv = (X - mean) / std
    return savgol_filter(snv, window_length=15, polyorder=2, deriv=1, axis=1)[:, ::10]


def evaluate_glucose(datasets_dir: Path) -> dict[str, object]:
    nir_dir = datasets_dir / "glucose" / "aqueous_nir"
    cal_path = nir_dir / "CalibrationData.txt"
    val_path = nir_dir / "ValidationData.txt"

    if not cal_path.exists() or not val_path.exists():
        return {
            "module": "Blood Glucose",
            "status": "Experimental – Clinical blood glucose validation pending.",
            "metrics_available": False,
            "limitation": "Aqueous NIR CalibrationData.txt / ValidationData.txt not found.",
        }

    X_cal_raw, y_cal_mM, _ = load_aqueous_nir_split(cal_path)
    X_val_raw, y_val_mM, _ = load_aqueous_nir_split(val_path)

    X_train = preprocess_nir(X_cal_raw.to_numpy(dtype=float))
    X_test = preprocess_nir(X_val_raw.to_numpy(dtype=float))
    y_train_mgdl = y_cal_mM.to_numpy(dtype=float) * 18.0182
    y_test_mgdl = y_val_mM.to_numpy(dtype=float) * 18.0182

    models: dict[str, object] = {
        "plsr": PLSRegression(n_components=8),
        "svr_rbf": Pipeline([("scaler", StandardScaler()), ("pca", PCA(n_components=20)), ("svr", SVR(kernel="rbf", C=50.0))]),
        "random_forest": Pipeline([("pca", PCA(n_components=20)), ("rf", RandomForestRegressor(n_estimators=100, random_state=42))]),
        "gradient_boosting": Pipeline([("pca", PCA(n_components=20)), ("gbr", GradientBoostingRegressor(n_estimators=100, random_state=42))]),
    }
    if XGBRegressor is not None:
        models["xgboost"] = Pipeline([("pca", PCA(n_components=20)), ("xgb", XGBRegressor(n_estimators=100, random_state=42))])

    model_results: dict[str, dict[str, object]] = {}
    best_model = None
    best_mae = float("inf")

    for name, est in models.items():
        est.fit(X_train, y_train_mgdl)
        preds = np.asarray(est.predict(X_test)).ravel()
        m = compute_regression_metrics(y_test_mgdl, preds)
        model_results[name] = {
            "metrics_mg_dl": m,
            "pred_vs_actual_sample": [
                {"actual": round(float(a), 1), "predicted": round(float(p), 1)}
                for a, p in zip(y_test_mgdl[:40], preds[:40])
            ],
        }
        if m["mae"] < best_mae:
            best_mae = m["mae"]
            best_model = name

    return {
        "module": "Blood Glucose",
        "status": "Experimental – Clinical blood glucose validation pending.",
        "dataset": "DataverseNO Aqueous Glucose NIR Spectroscopy (doi:10.18710/NSHFAK)",
        "modality": "NIR Absorption Spectroscopy (NOT human blood or RGB webcam)",
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "best_model": best_model,
        "best_metrics_mg_dl": model_results[best_model]["metrics_mg_dl"] if best_model else None,
        "models": model_results,
        "metrics_available": True,
        "limitation": (
            "Measured on aqueous PBS laboratory mixtures using an XDS NIR spectrometer. "
            "Must NOT be reported as human clinical blood glucose accuracy or used on RGB webcam inputs."
        ),
    }

