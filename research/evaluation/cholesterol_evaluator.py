"""Cholesterol research validation evaluator and dataset-readiness report."""

from __future__ import annotations

from pathlib import Path


def evaluate_cholesterol() -> dict[str, object]:
    ml_chol_dir = Path(__file__).resolve().parents[2] / "ml-research" / "datasets" / "cholesterol"
    spectra_csv = ml_chol_dir / "cholesterol_spectra.csv"
    raman_dir = ml_chol_dir / "raman_lipids"
    raman_files = [p.name for p in raman_dir.glob("*") if p.is_file()] if raman_dir.exists() else []

    return {
        "module": "Cholesterol",
        "modality": "Experimental Ocular Colorimetric Analysis (NOT serum lipid measurement)",
        "status": "Pending suitable reference dataset and independent laboratory validation.",
        "dataset": None,
        "participants_evaluated": 0,
        "recordings_evaluated": 0,
        "mae": None,
        "rmse": None,
        "metrics_available": False,
        "dataset_readiness": {
            "xanthelasma_ocular_imaging": {
                "purpose": "Visual eyelid plaque candidate classification only (does NOT measure serum cholesterol).",
                "local_available": False,
                "note": "Requires IRB/clinical dermatology or ophthalmology labelled eyelid image dataset.",
            },
            "raman_lipid_spectroscopy": {
                "purpose": "Pure lipid spectral characterization (RODBUK doi:10.57903/UJ/VQDUMD, IFJ PAN doi:10.48733/IFJPAN/5TCWBK) — not human serum LDL/HDL.",
                "local_files": raman_files,
                "local_available": len(raman_files) > 0,
            },
            "paired_serum_lipid_panel": {
                "purpose": "Required for Total, LDL, and HDL cholesterol regression.",
                "expected_path": str(spectra_csv.name),
                "local_available": spectra_csv.exists(),
                "note": "No public RGB facial-video dataset pairs with laboratory Total/LDL/HDL lipid panels.",
            },
        },
        "limitation": (
            "No public dataset pairs ordinary RGB facial images with laboratory serum "
            "Total/LDL/HDL cholesterol measurements. Live webcam runs ocular colorimetric "
            "analysis (HSV/CIELAB b* xanthelasma candidate detection) only."
        ),
    }
