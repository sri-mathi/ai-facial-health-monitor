"""Cholesterol research validation evaluator."""

from __future__ import annotations


def evaluate_cholesterol() -> dict[str, object]:
    return {
        "module": "Cholesterol",
        "status": "Pending suitable reference dataset and independent laboratory validation.",
        "dataset": None,
        "participants_evaluated": 0,
        "recordings_evaluated": 0,
        "mae": None,
        "rmse": None,
        "metrics_available": False,
        "limitation": (
            "No public dataset pairs ordinary RGB facial images with laboratory serum "
            "Total/LDL/HDL cholesterol measurements. Live webcam runs ocular colorimetric "
            "analysis (HSV/CIELAB b* xanthelasma candidate detection) only."
        ),
    }

