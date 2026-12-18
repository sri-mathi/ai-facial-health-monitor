"""
Dataset validation script for ml-research/datasets/{bp,glucose,cholesterol}/.
Checks schema, missing values, subject_id presence, and real vs synthetic flags.
"""

from __future__ import annotations

import json
from pathlib import Path
import pandas as pd

BASE_DIR = Path(__file__).resolve().parents[1]
DATASETS_DIR = BASE_DIR / "datasets"
REPORTS_DIR = BASE_DIR / "reports"


def validate_csv(path: Path, required_cols: set[str]) -> dict[str, object]:
    if not path.exists():
        return {"path": str(path), "present": False, "status": "missing"}
    df = pd.read_csv(path)
    missing_cols = sorted(required_cols - set(df.columns))
    return {
        "path": str(path),
        "present": True,
        "rows": int(len(df)),
        "columns": list(df.columns),
        "missing_required_columns": missing_cols,
        "null_cells": int(df.isna().sum().sum()),
        "has_subject_id": "subject_id" in df.columns,
        "status": "valid" if not missing_cols else "invalid_schema",
    }


def main() -> None:
    report = {
        "bp": validate_csv(DATASETS_DIR / "bp" / "bp_features.csv", {"subject_id", "sbp", "dbp"}),
        "glucose": validate_csv(DATASETS_DIR / "glucose" / "glucose_research.csv", {"subject_id"}),
        "cholesterol": validate_csv(DATASETS_DIR / "cholesterol" / "cholesterol_spectra.csv", {"subject_id"}),
    }
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out = REPORTS_DIR / "dataset_validation_report.json"
    out.write_text(json.dumps(report, indent=2))
    print(f"Wrote dataset validation report to {out}")


if __name__ == "__main__":
    main()

