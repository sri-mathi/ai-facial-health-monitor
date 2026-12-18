"""
Validate downloaded datasets in research/datasets/ for integrity,
missing reference files, and readiness for evaluation.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATASETS_DIR = ROOT / "datasets"
REPORTS_DIR = ROOT / "reports"


def validate_ubfc(ubfc_dir: Path) -> dict[str, object]:
    subjects = sorted(p.parent for p in ubfc_dir.glob("**/vid.avi"))
    valid = 0
    missing_gt = 0
    for subj in subjects:
        if (subj / "ground_truth.txt").exists():
            valid += 1
        else:
            missing_gt += 1
    return {
        "present": valid > 0,
        "recordings_found": len(subjects),
        "valid_with_ground_truth": valid,
        "missing_ground_truth": missing_gt,
        "status": "valid" if valid > 0 else "missing_or_manual_download",
    }


def validate_pure(pure_dir: Path) -> dict[str, object]:
    jsons = sorted(pure_dir.glob("**/*.json"))
    return {
        "present": len(jsons) > 0,
        "recordings_found": len(jsons),
        "status": "valid" if jsons else "missing_or_manual_request",
    }


def validate_aqueous_nir(nir_dir: Path) -> dict[str, object]:
    cal = nir_dir / "CalibrationData.txt"
    val = nir_dir / "ValidationData.txt"
    readme = nir_dir / "00_Readme.txt"
    return {
        "present": val.exists() or cal.exists(),
        "has_readme": readme.exists(),
        "has_calibration_data": cal.exists(),
        "has_validation_data": val.exists(),
        "status": "valid" if (val.exists() or cal.exists()) else "missing",
    }


def main() -> None:
    report = {
        "ubfc_rppg": validate_ubfc(DATASETS_DIR / "hr" / "UBFC-rPPG"),
        "pure": validate_pure(DATASETS_DIR / "hr" / "PURE"),
        "aqueous_nir_glucose": validate_aqueous_nir(
            DATASETS_DIR / "glucose" / "aqueous_nir"
        ),
    }
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out = REPORTS_DIR / "dataset_validation.json"
    out.write_text(json.dumps(report, indent=2))
    print(f"Saved dataset validation report to {out}")


if __name__ == "__main__":
    main()

