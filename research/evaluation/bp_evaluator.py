"""Blood Pressure research validation evaluator."""

from __future__ import annotations

import json
from pathlib import Path


def evaluate_bp() -> dict[str, object]:
    ptt_report_path = (
        Path(__file__).resolve().parents[2]
        / "ml-research"
        / "reports"
        / "bp_ptt_ppg_evaluation.json"
    )
    offline_summary = None
    if ptt_report_path.exists():
        try:
            data = json.loads(ptt_report_path.read_text())
            sbp_ridge = data.get("targets", {}).get("sbp", {}).get("ridge", {}).get("metrics")
            sbp_mean = data.get("targets", {}).get("sbp", {}).get("baseline_mean", {}).get("metrics")
            offline_summary = {
                "dataset": data.get("dataset"),
                "modality": data.get("modality"),
                "unique_subjects": data.get("unique_subjects"),
                "sbp_ridge_metrics": sbp_ridge,
                "sbp_baseline_mean_metrics": sbp_mean,
                "diagnosis": data.get("diagnosis"),
                "compatible_with_webcam": False,
            }
        except (OSError, json.JSONDecodeError):
            offline_summary = None

    return {
        "module": "Blood Pressure",
        "modality": "Facial rPPG Morphology (Live) / Contact PPG (Offline Only)",
        "status": "Pending independent BP reference validation.",
        "dataset": None,
        "participants_evaluated": 0,
        "recordings_evaluated": 0,
        "mae": None,
        "rmse": None,
        "metrics_available": False,
        "offline_contact_sensor_research": offline_summary,
        "limitation": (
            "No paired facial-video + cuff-BP dataset is publicly downloadable without "
            "institutional EULA (BP4D+, VitalVideos, CLBP-400). Live webcam extracts "
            "Pulse Morphology Index (PMI) and MAD-filtered HRV only. Offline PhysioNet "
            "PTT-PPG results are contact fingertip PPG and are NOT transferred to webcam."
        ),
    }
