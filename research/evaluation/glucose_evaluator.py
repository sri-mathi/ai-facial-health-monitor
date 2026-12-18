"""
Aqueous Glucose NIR Spectroscopy evaluator (doi:10.18710/NSHFAK).
1. Primary unbiased benchmark: Leave-One-Cuvette-Out grouped CV across
   CalibrationData.txt (252) + ValidationData.txt (114) = 366 samples,
   preventing cuvette leakage, with nested cuvette-grouped PLSR component selection.
2. Separately labelled reproduction: Official CalibrationData -> ValidationData
   file split (note: cuvettes 2, 3, and 4 appear in both files).
"""

from __future__ import annotations

from pathlib import Path
import sys
import numpy as np
from scipy.signal import savgol_filter
from sklearn.cross_decomposition import PLSRegression
from sklearn.decomposition import PCA
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

EVAL_DIR = Path(__file__).resolve().parent
sys.path.append(str(EVAL_DIR))
from dataset_loader import load_aqueous_nir_split, load_aqueous_nir_with_metadata
from metrics import compute_regression_metrics


def preprocess_nir(X: np.ndarray) -> np.ndarray:
    mean = np.mean(X, axis=1, keepdims=True)
    std = np.std(X, axis=1, keepdims=True) + 1e-8
    snv = (X - mean) / std
    return savgol_filter(snv, window_length=15, polyorder=2, deriv=1, axis=1)[:, ::10]


def _residual_diagnostics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float | int]:
    err = y_pred - y_true
    abs_err = np.abs(err)
    return {
        "mean_bias_mg_dl": round(float(np.mean(err)), 3),
        "std_error_mg_dl": round(float(np.std(err, ddof=1)), 3),
        "max_abs_error_mg_dl": round(float(np.max(abs_err)), 3),
        "count_gt_100_mg_dl": int(np.sum(abs_err > 100.0)),
        "count_gt_200_mg_dl": int(np.sum(abs_err > 200.0)),
    }


def _select_plsr_components(
    X_tr: np.ndarray,
    y_tr: np.ndarray,
    groups_tr: np.ndarray,
    candidates: tuple[int, ...] = (2, 4, 6, 8, 10, 12),
) -> int:
    inner_logo = LeaveOneGroupOut()
    best_n = candidates[0]
    best_mae = float("inf")
    for n_comp in candidates:
        preds = np.zeros_like(y_tr, dtype=float)
        for tr_i, va_i in inner_logo.split(X_tr, y_tr, groups_tr):
            est = Pipeline([("scaler", StandardScaler()), ("plsr", PLSRegression(n_components=n_comp))])
            est.fit(X_tr[tr_i], y_tr[tr_i])
            preds[va_i] = np.asarray(est.predict(X_tr[va_i])).ravel()
        mae = float(np.mean(np.abs(preds - y_tr)))
        if mae < best_mae:
            best_mae = mae
            best_n = n_comp
    return best_n


def _build_fixed_models() -> dict[str, Pipeline]:
    return {
        "plsr_8": Pipeline([("scaler", StandardScaler()), ("plsr", PLSRegression(n_components=8))]),
        "ridge": Pipeline([("scaler", StandardScaler()), ("ridge", Ridge(alpha=10.0))]),
        "svr_rbf": Pipeline([("scaler", StandardScaler()), ("pca", PCA(n_components=20)), ("svr", SVR(kernel="rbf", C=50.0))]),
        "random_forest": Pipeline([("pca", PCA(n_components=20)), ("rf", RandomForestRegressor(n_estimators=100, random_state=42))]),
    }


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

    X_cal_raw, y_cal_mM, cuv_cal = load_aqueous_nir_split(cal_path)
    X_val_raw, y_val_mM, cuv_val = load_aqueous_nir_split(val_path)

    X_cal = preprocess_nir(X_cal_raw.to_numpy(dtype=float))
    X_val = preprocess_nir(X_val_raw.to_numpy(dtype=float))
    y_cal = y_cal_mM.to_numpy(dtype=float) * 18.0182
    y_val = y_val_mM.to_numpy(dtype=float) * 18.0182

    # 1. Cuvette-grouped independent CV (prevents cuvette leakage)
    X_all = np.vstack([X_cal, X_val])
    y_all = np.concatenate([y_cal, y_val])
    cuv_all = np.concatenate([cuv_cal.to_numpy(), cuv_val.to_numpy()])
    logo = LeaveOneGroupOut()

    grouped_results: dict[str, dict[str, object]] = {}
    best_model = None
    best_mae = float("inf")

    # Nested cuvette-grouped PLSR component selection
    nested_preds = np.zeros_like(y_all, dtype=float)
    selected_components: list[int] = []
    fold_details: list[dict[str, object]] = []
    for tr_idx, te_idx in logo.split(X_all, y_all, cuv_all):
        best_n = _select_plsr_components(X_all[tr_idx], y_all[tr_idx], cuv_all[tr_idx])
        selected_components.append(best_n)
        est = Pipeline([("scaler", StandardScaler()), ("plsr", PLSRegression(n_components=best_n))])
        est.fit(X_all[tr_idx], y_all[tr_idx])
        fold_preds = np.asarray(est.predict(X_all[te_idx])).ravel()
        nested_preds[te_idx] = fold_preds
        fold_details.append({
            "held_out_cuvette": int(cuv_all[te_idx][0]),
            "train_cuvettes": sorted({int(c) for c in cuv_all[tr_idx]}),
            "train_samples": int(len(tr_idx)),
            "test_samples": int(len(te_idx)),
            "selected_n_components": best_n,
            "metrics_mg_dl": compute_regression_metrics(y_all[te_idx], fold_preds),
        })

    nested_metrics = compute_regression_metrics(y_all, nested_preds)
    grouped_results["plsr_nested"] = {
        "metrics_mg_dl": nested_metrics,
        "residuals": _residual_diagnostics(y_all, nested_preds),
        "selected_components_per_fold": selected_components,
        "folds": fold_details,
        "pred_vs_actual_sample": [
            {"actual": round(float(a), 1), "predicted": round(float(p), 1)}
            for a, p in zip(y_all[::3], nested_preds[::3])
        ],
    }
    best_model = "plsr_nested"
    best_mae = nested_metrics["mae"]

    # Fixed models under identical Leave-One-Cuvette-Out CV
    for name, est_template in _build_fixed_models().items():
        preds = np.zeros_like(y_all, dtype=float)
        for tr_idx, te_idx in logo.split(X_all, y_all, cuv_all):
            est = _build_fixed_models()[name]
            est.fit(X_all[tr_idx], y_all[tr_idx])
            preds[te_idx] = np.asarray(est.predict(X_all[te_idx])).ravel()
        m = compute_regression_metrics(y_all, preds)
        grouped_results[name] = {
            "metrics_mg_dl": m,
            "residuals": _residual_diagnostics(y_all, preds),
            "pred_vs_actual_sample": [
                {"actual": round(float(a), 1), "predicted": round(float(p), 1)}
                for a, p in zip(y_all[::3], preds[::3])
            ],
        }
        if m["mae"] < best_mae:
            best_mae = m["mae"]
            best_model = name

    # 2. Separately labelled official CalibrationData -> ValidationData reproduction (shared cuvettes)
    repro_models: dict[str, dict[str, object]] = {}
    extreme_outliers: list[dict[str, object]] = []
    for name, est in _build_fixed_models().items():
        est.fit(X_cal, y_cal)
        preds = np.asarray(est.predict(X_val)).ravel()
        repro_models[name] = {
            "metrics_mg_dl": compute_regression_metrics(y_val, preds),
            "residuals": _residual_diagnostics(y_val, preds),
        }
        if name == "plsr_8":
            _, val_meta = load_aqueous_nir_with_metadata(val_path)
            for idx in np.where(np.abs(preds - y_val) > 200.0)[0]:
                row = val_meta.iloc[int(idx)]
                extreme_outliers.append({
                    "val_index": int(idx),
                    "actual_mg_dl": round(float(y_val[idx]), 2),
                    "predicted_mg_dl": round(float(preds[idx]), 2),
                    "abs_error_mg_dl": round(float(abs(preds[idx] - y_val[idx])), 2),
                    "cuvette": int(row.iloc[6]),
                    "day": int(row.iloc[7]),
                    "temperature_c": round(float(row.iloc[5]), 2),
                    "lactate_mM": round(float(row.iloc[1]), 2),
                    "acetaminophen_mM": round(float(row.iloc[2]), 2),
                    "caffeine_mM": round(float(row.iloc[3]), 2),
                    "ethanol_mM": round(float(row.iloc[4]), 2),
                })

    # 3. Deep Investigation: PLSR component sensitivity, cuvette stats, PCA, wavelength sensitivity
    plsr_sensitivity: list[dict[str, object]] = []
    for n_comp in (2, 4, 6, 8, 10, 12):
        preds_c = np.zeros_like(y_all, dtype=float)
        for tr_idx, te_idx in logo.split(X_all, y_all, cuv_all):
            est = Pipeline([("scaler", StandardScaler()), ("plsr", PLSRegression(n_components=n_comp))])
            est.fit(X_all[tr_idx], y_all[tr_idx])
            preds_c[te_idx] = np.asarray(est.predict(X_all[te_idx])).ravel()
        plsr_sensitivity.append({"n_components": n_comp, **compute_regression_metrics(y_all, preds_c)})

    X_raw_all = np.vstack([X_cal_raw.to_numpy(dtype=float), X_val_raw.to_numpy(dtype=float)])
    cuvette_stats = {}
    cuvette_curves: dict[int, list[float]] = {}
    for cuv in sorted({int(c) for c in cuv_all}):
        mask = cuv_all == cuv
        raw_sub = X_raw_all[mask]
        cuvette_stats[str(cuv)] = {
            "samples": int(np.sum(mask)),
            "mean_raw_absorbance": round(float(np.mean(raw_sub)), 5),
            "std_raw_absorbance": round(float(np.std(raw_sub)), 5),
        }
        cuvette_curves[cuv] = [round(float(v), 4) for v in np.mean(raw_sub[:, ::40], axis=0)]

    pca_2d = PCA(n_components=2, random_state=42).fit_transform(StandardScaler().fit_transform(X_all))
    pca_points = [
        {"pc1": round(float(x[0]), 3), "pc2": round(float(x[1]), 3), "cuvette": int(c)}
        for x, c in zip(pca_2d, cuv_all)
    ]

    plsr_full = PLSRegression(n_components=8).fit(StandardScaler().fit_transform(X_all), y_all)
    coefs = np.abs(np.asarray(plsr_full.coef_).ravel())
    top_wl_idx = np.argsort(coefs)[::-1][:10]
    top_wavelengths = [
        {"subsampled_bin": int(i), "abs_plsr_coef": round(float(coefs[i]), 3)}
        for i in top_wl_idx
    ]

    return {
        "module": "Blood Glucose",
        "status": "Experimental – Clinical blood glucose validation pending.",
        "dataset": "DataverseNO Aqueous Glucose NIR Spectroscopy (doi:10.18710/NSHFAK)",
        "modality": "NIR Absorption Spectroscopy (NOT human blood or RGB webcam)",
        "validation_protocol": "Leave-One-Cuvette-Out Grouped CV (zero cuvette leakage)",
        "total_samples": int(len(y_all)),
        "train_samples": int(len(X_cal)),
        "test_samples": int(len(X_val)),
        "cuvettes": sorted({int(c) for c in cuv_all}),
        "best_model": best_model,
        "best_metrics_mg_dl": grouped_results[best_model]["metrics_mg_dl"] if best_model else None,
        "models": grouped_results,
        "official_calibration_to_validation_reproduction": {
            "note": "Official file split (CalibrationData -> ValidationData); cuvettes [2, 3, 4] appear in both files.",
            "calibration_samples": int(len(X_cal)),
            "validation_samples": int(len(X_val)),
            "calibration_cuvettes": sorted({int(c) for c in cuv_cal}),
            "validation_cuvettes": sorted({int(c) for c in cuv_val}),
            "models": repro_models,
        },
        "deep_investigation": {
            "cuvette_spectral_stats": cuvette_stats,
            "plsr_component_sensitivity_grouped_cv": plsr_sensitivity,
            "extreme_residual_samples_gt_200_mg_dl": extreme_outliers,
            "top_wavelength_sensitivity": top_wavelengths,
            "pca_points": pca_points,
            "cuvette_mean_spectra": cuvette_curves,
        },
        "metrics_available": True,
        "limitation": (
            "Measured on aqueous PBS laboratory mixtures (0-900.9 mg/dL with lactate/ethanol/acetaminophen/caffeine interferents) "
            "using an XDS NIR spectrometer. Must NOT be reported as human clinical blood glucose accuracy or used on RGB webcam inputs."
        ),
    }
