"""Generate consolidated JSON, CSV, and Markdown validation reports."""

from __future__ import annotations

import csv
import datetime
import json
from pathlib import Path


def write_consolidated_reports(
    reports_dir: Path,
    validation: dict[str, object],
    hr: dict[str, object],
    bp: dict[str, object],
    glucose: dict[str, object],
    cholesterol: dict[str, object],
) -> None:
    reports_dir.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.datetime.now(datetime.timezone.utc).isoformat()

    (reports_dir / "heart_rate_report.json").write_text(json.dumps(hr, indent=2))
    (reports_dir / "glucose_report.json").write_text(json.dumps(glucose, indent=2))

    models_root = Path(__file__).resolve().parents[2] / "ml-research" / "models"
    model_artifacts = {
        sub: sorted(p.name for p in (models_root / sub).glob("*.joblib"))
        if (models_root / sub).exists()
        else []
        for sub in ("blood_pressure", "glucose", "cholesterol")
    }

    summary_rows = [
        {
            "module": "Heart Rate",
            "modality_category": "Live facial measurement (rPPG DSP) / Offline video benchmark pending",
            "dataset": "UBFC-rPPG / PURE (manual placement)",
            "participants": hr.get("participants_evaluated", 0),
            "recordings": hr.get("recordings_evaluated", 0),
            "mae": hr.get("mae"),
            "rmse": hr.get("rmse"),
            "model_artifact_available": False,
            "status": hr.get("status"),
        },
        {
            "module": "Blood Pressure",
            "modality_category": "Offline contact-sensor research (PTT-PPG); facial-BP dataset unavailable",
            "dataset": "None (paired facial-BP EULA required)",
            "participants": 0,
            "recordings": 0,
            "mae": None,
            "rmse": None,
            "model_artifact_available": len(model_artifacts["blood_pressure"]) > 0,
            "status": bp.get("status"),
        },
        {
            "module": "Blood Glucose (Aqueous NIR)",
            "modality_category": "Offline spectroscopy research (NIR cuvette; NOT RGB webcam)",
            "dataset": glucose.get("dataset"),
            "participants": 0,
            "recordings": glucose.get("total_samples", 0),
            "mae": (glucose.get("best_metrics_mg_dl") or {}).get("mae"),
            "rmse": (glucose.get("best_metrics_mg_dl") or {}).get("rmse"),
            "model_artifact_available": len(model_artifacts["glucose"]) > 0,
            "status": glucose.get("status"),
        },
        {
            "module": "Cholesterol",
            "modality_category": "Dataset unavailable (live ocular colorimetric features only)",
            "dataset": "None (lab lipid dataset unavailable)",
            "participants": 0,
            "recordings": 0,
            "mae": None,
            "rmse": None,
            "model_artifact_available": len(model_artifacts["cholesterol"]) > 0,
            "status": cholesterol.get("status"),
        },
    ]

    import platform
    import numpy as np
    import scipy
    import sklearn

    summary = {
        "generated_at": timestamp,
        "reproduce_command": "python3 research/evaluation/run_all.py",
        "future_research_target": "85-95% (Target Only — Not Achieved)",
        "software_versions": {
            "python": platform.python_version(),
            "numpy": np.__version__,
            "scipy": scipy.__version__,
            "scikit_learn": sklearn.__version__,
        },
        "dataset_versions": {
            "physionet_ptt_ppg": "v1.1.0 (15 sitting subjects, contact PPG + ECG)",
            "dataverse_aqueous_nir_glucose": "doi:10.18710/NSHFAK (366 samples, cuvettes 2/3/4)",
            "ubfc_rppg_pure": "Not locally present (manual download required)",
            "cholesterol_lipids": "Unavailable",
        },
        "evaluation_protocols": {
            "heart_rate": "Live browser POS/CHROM/ICA + SQI; offline UBFC/PURE benchmark pending",
            "blood_pressure": "Recording-level median aggregation, 5-fold subject-independent GroupKFold (N=15)",
            "blood_glucose_nir": "Leave-One-Cuvette-Out Grouped CV (N=366, zero cuvette leakage) + separate official split reproduction",
            "cholesterol": "Live ocular HSV/CIELAB colorimetric analysis only; clinical lipid panel unavailable",
        },
        "dataset_validation": validation,
        "model_artifacts": model_artifacts,
        "modules": summary_rows,
    }
    (reports_dir / "validation_summary.json").write_text(json.dumps(summary, indent=2))

    with (reports_dir / "validation_summary.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(summary_rows[0].keys()))
        writer.writeheader()
        writer.writerows(summary_rows)

    md_lines = [
        "# Consolidated Pre-Deployment Research Validation Report",
        "",
        f"**Generated:** {timestamp}",
        "**Future Research Target:** 85–95% *(Target Only — Not Achieved)*",
        "",
        "## Module Validation Summary",
        "| Module | Dataset | Participants | Recordings/Samples | MAE | RMSE | Status |",
        "|---|---|---|---|---|---|---|",
    ]
    for r in summary_rows:
        md_lines.append(
            f"| {r['module']} | {r['dataset']} | {r['participants']} | {r['recordings']} | "
            f"{r['mae'] if r['mae'] is not None else 'N/A'} | {r['rmse'] if r['rmse'] is not None else 'N/A'} | {r['status']} |"
        )
    md_lines.extend(
        [
            "",
            "## Scientific Limitations",
            f"- **Heart Rate:** {hr.get('limitation')}",
            f"- **Blood Pressure:** {bp.get('limitation')}",
            f"- **Blood Glucose:** {glucose.get('limitation')}",
            f"- **Cholesterol:** {cholesterol.get('limitation')}",
        ]
    )
    (reports_dir / "validation_report.md").write_text("\n".join(md_lines))

