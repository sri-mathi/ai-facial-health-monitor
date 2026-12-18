"""Dataset availability and integrity validation."""

from __future__ import annotations

import sys
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parents[1] / "scripts"
sys.path.append(str(SCRIPTS_DIR))
from validate_datasets import validate_aqueous_nir, validate_pure, validate_ubfc


def validate_all_datasets(datasets_dir: Path) -> dict[str, dict[str, object]]:
    return {
        "ubfc_rppg": validate_ubfc(datasets_dir / "hr" / "UBFC-rPPG"),
        "pure": validate_pure(datasets_dir / "hr" / "PURE"),
        "aqueous_nir_glucose": validate_aqueous_nir(datasets_dir / "glucose" / "aqueous_nir"),
    }

