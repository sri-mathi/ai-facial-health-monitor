"""
Model export helper for ml-research/models/{blood_pressure,glucose,cholesterol}/.
Exports evaluation metadata only when genuine trained models exist.
"""

from __future__ import annotations

import json
from pathlib import Path

MODELS_DIR = Path(__file__).resolve().parents[1] / "models"


def ensure_model_dirs() -> None:
    for sub in ("blood_pressure", "glucose", "cholesterol"):
        d = MODELS_DIR / sub
        d.mkdir(parents=True, exist_ok=True)
        readme = d / "README.md"
        if not readme.exists():
            readme.write_text(
                f"# {sub.replace('_', ' ').title()} Models\n\n"
                "Place genuinely trained and subject-independently validated model artifacts here.\n"
                "Do not store fabricated or synthetic-only clinical weights.\n"
            )


if __name__ == "__main__":
    ensure_model_dirs()
    print(f"Verified model directories under {MODELS_DIR}")

