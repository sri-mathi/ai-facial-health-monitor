"""
Evaluation metrics and Bland-Altman analysis for Blood Pressure regression models.
"""

from __future__ import annotations

import numpy as np


def evaluate_bp_predictions(
    y_true: np.ndarray, y_pred: np.ndarray
) -> dict[str, float]:
    """
    Compute MAE, RMSE, Bias (mean error), and Bland-Altman 95% Limits of Agreement.
    """
    errors = y_pred - y_true
    mae = float(np.mean(np.abs(errors)))
    rmse = float(np.sqrt(np.mean(errors**2)))
    bias = float(np.mean(errors))
    sd_diff = float(np.std(errors, ddof=1)) if len(errors) > 1 else 0.0
    loa_upper = bias + 1.96 * sd_diff
    loa_lower = bias - 1.96 * sd_diff

    return {
        "mae": round(mae, 3),
        "rmse": round(rmse, 3),
        "bias": round(bias, 3),
        "sd_diff": round(sd_diff, 3),
        "bland_altman_loa_lower": round(loa_lower, 3),
        "bland_altman_loa_upper": round(loa_upper, 3),
    }

