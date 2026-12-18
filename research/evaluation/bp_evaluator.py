"""Blood Pressure research validation evaluator."""

from __future__ import annotations


def evaluate_bp() -> dict[str, object]:
    return {
        "module": "Blood Pressure",
        "status": "Pending independent BP reference validation.",
        "dataset": None,
        "participants_evaluated": 0,
        "recordings_evaluated": 0,
        "mae": None,
        "rmse": None,
        "metrics_available": False,
        "limitation": (
            "No paired facial-video + cuff-BP dataset is publicly downloadable without "
            "institutional EULA (BP4D+, VitalVideos, CLBP-400). Live webcam extracts "
            "Pulse Morphology Index (PMI) and MAD-filtered HRV only."
        ),
    }

