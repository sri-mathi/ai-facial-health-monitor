"""Evaluation metrics for Heart Rate (rPPG) and Spectroscopy Regression."""

from __future__ import annotations

import numpy as np
from scipy.stats import pearsonr
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


def compute_hr_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float | None]:
    valid_mask = np.isfinite(y_true) & np.isfinite(y_pred)
    n_total = len(y_true)
    n_valid = int(np.sum(valid_mask))
    if n_valid == 0:
        return {
            "mae_bpm": None,
            "rmse_bpm": None,
            "pearson_r": None,
            "within_3_bpm_pct": None,
            "within_5_bpm_pct": None,
            "success_rate_pct": 0.0,
        }

    yt = y_true[valid_mask]
    yp = y_pred[valid_mask]
    abs_err = np.abs(yp - yt)
    r_val = float(pearsonr(yt, yp)[0]) if n_valid >= 2 and np.std(yt) > 0 and np.std(yp) > 0 else None

    return {
        "mae_bpm": round(float(mean_absolute_error(yt, yp)), 3),
        "rmse_bpm": round(float(np.sqrt(mean_squared_error(yt, yp))), 3),
        "pearson_r": round(r_val, 4) if r_val is not None else None,
        "within_3_bpm_pct": round(float(np.mean(abs_err <= 3.0) * 100.0), 2),
        "within_5_bpm_pct": round(float(np.mean(abs_err <= 5.0) * 100.0), 2),
        "success_rate_pct": round(float((n_valid / n_total) * 100.0), 2) if n_total > 0 else 0.0,
    }


def compute_regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    abs_err = np.abs(y_pred - y_true)
    return {
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 3),
        "rmse": round(float(np.sqrt(mean_squared_error(y_true, y_pred))), 3),
        "r2": round(float(r2_score(y_true, y_pred)), 4),
        "median_ae": round(float(np.median(abs_err)), 3),
        "p90_ae": round(float(np.percentile(abs_err, 90)), 3),
        "p95_ae": round(float(np.percentile(abs_err, 95)), 3),
    }

