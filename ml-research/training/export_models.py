"""
Model artifact export helper for ml-research/models/{blood_pressure,glucose,cholesterol}/.
Exports preprocessing pipeline, trained estimator, feature schema, dataset metadata,
training configuration, evaluation metrics, validation split details, and software versions
ONLY for models that pass evaluation. Never exports dummy or placeholder models.
"""

from __future__ import annotations

import datetime
import json
import platform
from pathlib import Path
import sys
import joblib
import numpy as np
import scipy
import sklearn

MODELS_DIR = Path(__file__).resolve().parents[1] / "models"


def ensure_model_dirs() -> None:
    for sub in ("blood_pressure", "glucose", "cholesterol"):
        d = MODELS_DIR / sub
        d.mkdir(parents=True, exist_ok=True)
        readme = d / "README.md"
        if not readme.exists():
            readme.write_text(
                f"# {sub.replace('_', ' ').title()} Models\n\n"
                "Place genuinely trained and group-independently validated model artifacts here.\n"
                "Do not store fabricated or synthetic-only clinical weights.\n"
            )


def get_software_versions() -> dict[str, str]:
    return {
        "python": platform.python_version(),
        "scikit_learn": sklearn.__version__,
        "numpy": np.__version__,
        "scipy": scipy.__version__,
        "joblib": joblib.__version__,
    }


def export_validated_model(
    module: str,
    model_name: str,
    pipeline: object,
    feature_schema: dict[str, object],
    dataset_metadata: dict[str, object],
    training_config: dict[str, object],
    evaluation_metrics: dict[str, object],
    validation_split: dict[str, object],
    passed_evaluation: bool,
) -> Path | None:
    """Export a validated sklearn Pipeline + metadata.json under ml-research/models/<module>/."""
    ensure_model_dirs()
    if not passed_evaluation:
        return None

    target_dir = MODELS_DIR / module
    target_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = target_dir / f"{model_name}.joblib"
    joblib.dump(pipeline, artifact_path)

    metadata = {
        "module": module,
        "model_name": model_name,
        "artifact_file": artifact_path.name,
        "exported_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "feature_schema": feature_schema,
        "dataset_metadata": dataset_metadata,
        "training_config": training_config,
        "evaluation_metrics": evaluation_metrics,
        "validation_split": validation_split,
        "software_versions": get_software_versions(),
    }
    (target_dir / f"{model_name}_metadata.json").write_text(json.dumps(metadata, indent=2))
    return artifact_path


def list_exported_artifacts() -> dict[str, list[str]]:
    artifacts: dict[str, list[str]] = {}
    for sub in ("blood_pressure", "glucose", "cholesterol"):
        d = MODELS_DIR / sub
        artifacts[sub] = sorted(p.name for p in d.glob("*.joblib")) if d.exists() else []
    return artifacts


if __name__ == "__main__":
    ensure_model_dirs()
    print(f"Verified model directories under {MODELS_DIR}")
