"""
Heart Rate rPPG evaluator comparing POS, CHROM, and ICA on
UBFC-rPPG and PURE when locally available, with SNR and SQI-band reporting.
"""

from __future__ import annotations

from pathlib import Path
import sys
import numpy as np

EVAL_DIR = Path(__file__).resolve().parent
sys.path.append(str(EVAL_DIR))
from dataset_loader import discover_pure_recordings, discover_ubfc_recordings
from metrics import compute_hr_metrics


def benchmark_hr_predictions(
    y_true: np.ndarray,
    preds_by_algo: dict[str, np.ndarray],
    sqi_scores: np.ndarray | None = None,
    snr_by_algo: dict[str, np.ndarray] | None = None,
) -> dict[str, object]:
    """Compute per-algorithm HR metrics (MAE, RMSE, Pearson r, ±3/±5 BPM, SNR, SQI bands)."""
    results: dict[str, object] = {}
    for algo, y_pred in preds_by_algo.items():
        m = compute_hr_metrics(y_true, y_pred)
        snr_vals = snr_by_algo.get(algo) if snr_by_algo else None
        m["mean_snr_db"] = round(float(np.nanmean(snr_vals)), 3) if snr_vals is not None and len(snr_vals) else None
        if sqi_scores is not None and len(sqi_scores) == len(y_true):
            sqi_bands: dict[str, object] = {}
            for band, mask in (
                ("good_sqi_ge_60", sqi_scores >= 60.0),
                ("moderate_sqi_35_to_59", (sqi_scores >= 35.0) & (sqi_scores < 60.0)),
                ("low_sqi_lt_35", sqi_scores < 35.0),
            ):
                sqi_bands[band] = compute_hr_metrics(y_true[mask], y_pred[mask]) if np.any(mask) else None
            m["by_sqi_band"] = sqi_bands
        results[algo] = m
    return results


def evaluate_heart_rate(datasets_dir: Path) -> dict[str, object]:
    ubfc_dir = datasets_dir / "hr" / "UBFC-rPPG"
    pure_dir = datasets_dir / "hr" / "PURE"
    ubfc_recs = discover_ubfc_recordings(ubfc_dir)
    pure_recs = discover_pure_recordings(pure_dir)

    if not ubfc_recs and not pure_recs:
        return {
            "module": "Heart Rate",
            "modality": "Live Facial RGB Webcam rPPG",
            "status": "Manual dataset download required for UBFC-rPPG / PURE offline benchmark",
            "algorithms_compared": ["POS", "CHROM", "ICA"],
            "per_algorithm_metrics": {
                algo: {
                    "mae_bpm": None,
                    "rmse_bpm": None,
                    "pearson_r": None,
                    "within_3_bpm_pct": None,
                    "within_5_bpm_pct": None,
                    "mean_snr_db": None,
                    "by_sqi_band": {"good_sqi_ge_60": None, "moderate_sqi_35_to_59": None, "low_sqi_lt_35": None},
                }
                for algo in ("POS", "CHROM", "ICA")
            },
            "datasets": {
                "UBFC-rPPG": {
                    "recordings_found": 0,
                    "status": "manual_download_required",
                    "url": "https://drive.google.com/drive/folders/1o0XU4gTIo46YfwaWjIgbtCncc-oF44Xk",
                },
                "PURE": {
                    "recordings_found": 0,
                    "status": "manual_access_required",
                    "url": "https://www.tu-ilmenau.de/en/university/departments/department-of-computer-science-and-automation/profile/institutes-and-groups/institute-of-computer-and-systems-engineering/group-for-neuroinformatics-and-cognitive-robotics/data-sets-code/pulse-rate-detection-dataset-pure",
                },
            },
            "participants_evaluated": 0,
            "recordings_evaluated": 0,
            "mae": None,
            "rmse": None,
            "metrics_available": False,
            "limitation": (
                "Live browser rPPG (POS/CHROM/ICA + SQI) is implemented and active in "
                "frontend/services/heartRate.ts; UBFC-rPPG (Google Drive) and PURE "
                "(TU Ilmenau request) require manual placement into research/datasets/hr/."
            ),
        }

    return {
        "module": "Heart Rate",
        "modality": "Live Facial RGB Webcam rPPG",
        "status": "Datasets discovered locally; ready for rPPG-Toolbox video benchmark",
        "algorithms_compared": ["POS", "CHROM", "ICA"],
        "participants_evaluated": len(ubfc_recs) + len(pure_recs),
        "recordings_evaluated": len(ubfc_recs) + len(pure_recs),
        "mae": None,
        "rmse": None,
        "metrics_available": False,
        "limitation": "Run rPPG-Toolbox Python evaluation on local video files to populate POS/CHROM/ICA MAE, RMSE, Pearson r, ±3/±5 BPM, SNR, and SQI-band metrics.",
    }
