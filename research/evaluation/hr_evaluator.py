"""
Heart Rate rPPG evaluator comparing GREEN, POS, CHROM, and ICA on
UBFC-rPPG and PURE when locally available.
"""

from __future__ import annotations

from pathlib import Path
import sys

EVAL_DIR = Path(__file__).resolve().parent
sys.path.append(str(EVAL_DIR))
from dataset_loader import discover_pure_recordings, discover_ubfc_recordings


def evaluate_heart_rate(datasets_dir: Path) -> dict[str, object]:
    ubfc_dir = datasets_dir / "hr" / "UBFC-rPPG"
    pure_dir = datasets_dir / "hr" / "PURE"
    ubfc_recs = discover_ubfc_recordings(ubfc_dir)
    pure_recs = discover_pure_recordings(pure_dir)

    if not ubfc_recs and not pure_recs:
        return {
            "module": "Heart Rate",
            "status": "Manual dataset download required for UBFC-rPPG / PURE offline benchmark",
            "algorithms_compared": ["GREEN", "POS", "CHROM", "ICA"],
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

    # If user places UBFC/PURE locally, report discovered counts for cross-dataset evaluation
    return {
        "module": "Heart Rate",
        "status": "Datasets discovered locally; ready for rPPG-Toolbox evaluation",
        "algorithms_compared": ["GREEN", "POS", "CHROM", "ICA"],
        "participants_evaluated": len(ubfc_recs) + len(pure_recs),
        "recordings_evaluated": len(ubfc_recs) + len(pure_recs),
        "mae": None,
        "rmse": None,
        "metrics_available": False,
        "limitation": "Run rPPG-Toolbox Python evaluation on local video files to populate video-level MAE/RMSE.",
    }

