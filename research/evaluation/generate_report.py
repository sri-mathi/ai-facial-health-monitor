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

    summary_rows = [
        {
            "module": "Heart Rate",
            "dataset": "UBFC-rPPG / PURE (manual placement)",
            "participants": hr.get("participants_evaluated", 0),
            "recordings": hr.get("recordings_evaluated", 0),
            "mae": hr.get("mae"),
            "rmse": hr.get("rmse"),
            "status": hr.get("status"),
        },
        {
            "module": "Blood Pressure",
            "dataset": "None (paired facial-BP EULA required)",
            "participants": 0,
            "recordings": 0,
            "mae": None,
            "rmse": None,
            "status": bp.get("status"),
        },
        {
            "module": "Blood Glucose (Aqueous NIR)",
            "dataset": glucose.get("dataset"),
            "participants": 0,
            "recordings": glucose.get("test_samples", 0),
            "mae": (glucose.get("best_metrics_mg_dl") or {}).get("mae"),
            "rmse": (glucose.get("best_metrics_mg_dl") or {}).get("rmse"),
            "status": glucose.get("status"),
        },
        {
            "module": "Cholesterol",
            "dataset": "None (lab lipid dataset unavailable)",
            "participants": 0,
            "recordings": 0,
            "mae": None,
            "rmse": None,
            "status": cholesterol.get("status"),
        },
    ]

    summary = {
        "generated_at": timestamp,
        "future_research_target": "85-95% (Target Only — Not Achieved)",
        "dataset_validation": validation,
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

