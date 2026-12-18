"""
Subject-independent training pipeline for experimental SBP and DBP models.
Uses sklearn Pipeline (SimpleImputer + StandardScaler + Estimator),
subject-wise GroupKFold CV on the training split, and a separate held-out test set.
Requires a real paired dataset CSV in ml-research/datasets/bp/bp_features.csv.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import (
    ExtraTreesRegressor,
    GradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.impute import SimpleImputer
from sklearn.metrics import r2_score
from sklearn.model_selection import GroupKFold, GroupShuffleSplit, cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

sys.path.append(str(Path(__file__).resolve().parents[1]))
from evaluation.bland_altman import evaluate_bp_predictions

try:
    from xgboost import XGBRegressor
except ImportError:  # pragma: no cover
    XGBRegressor = None


DATASET_PATH = Path(__file__).resolve().parents[1] / "datasets" / "bp" / "bp_features.csv"
MODELS_DIR = Path(__file__).resolve().parents[1] / "models" / "blood_pressure"


def build_pipelines() -> dict[str, Pipeline]:
    estimators: dict[str, object] = {
        "random_forest": RandomForestRegressor(n_estimators=200, random_state=42),
        "extra_trees": ExtraTreesRegressor(n_estimators=200, random_state=42),
        "svr_rbf": SVR(kernel="rbf", C=10.0),
        "gradient_boosting": GradientBoostingRegressor(n_estimators=150, random_state=42),
    }
    if XGBRegressor is not None:
        estimators["xgboost"] = XGBRegressor(
            n_estimators=200, learning_rate=0.05, random_state=42
        )

    return {
        name: Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                ("regressor", est),
            ]
        )
        for name, est in estimators.items()
    }


def main() -> None:
    if not DATASET_PATH.exists():
        print(
            f"[INFO] No paired facial-video BP dataset found at {DATASET_PATH}.\n"
            "Training skipped. Never fabricate BP labels or use synthetic data as clinical ground truth."
        )
        return

    df = pd.read_csv(DATASET_PATH)
    required_cols = {"subject_id", "sbp", "dbp"}
    if not required_cols.issubset(df.columns):
        raise ValueError(f"Dataset must contain columns: {required_cols}")

    feature_cols = [c for c in df.columns if c not in required_cols]
    X = df[feature_cols].to_numpy(dtype=float)
    groups = df["subject_id"].to_numpy()

    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(splitter.split(X, groups=groups))

    n_train_groups = len(np.unique(groups[train_idx]))
    cv = GroupKFold(n_splits=min(5, max(2, n_train_groups)))

    results: dict[str, dict[str, object]] = {"sbp": {}, "dbp": {}}

    for target in ("sbp", "dbp"):
        y = df[target].to_numpy(dtype=float)
        X_train, X_test = X[train_idx], X[test_idx]
        y_train, y_test = y[train_idx], y[test_idx]
        g_train = groups[train_idx]

        for name, pipe in build_pipelines().items():
            cv_mae = -cross_val_score(
                pipe,
                X_train,
                y_train,
                groups=g_train,
                cv=cv,
                scoring="neg_mean_absolute_error",
            )
            pipe.fit(X_train, y_train)
            preds = pipe.predict(X_test)
            heldout = evaluate_bp_predictions(y_test, preds)
            heldout["r2"] = round(float(r2_score(y_test, preds)), 3)
            reg = pipe.named_steps["regressor"]
            feat_imp = (
                {
                    col: round(float(imp), 4)
                    for col, imp in zip(feature_cols, reg.feature_importances_)
                }
                if hasattr(reg, "feature_importances_")
                else None
            )
            results[target][name] = {
                "cv_mae_mean": round(float(np.mean(cv_mae)), 3),
                "cv_mae_std": round(float(np.std(cv_mae)), 3),
                "heldout_test": heldout,
                "feature_importances": feat_imp,
            }

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    report_path = MODELS_DIR / "bp_evaluation_report.json"
    report_path.write_text(json.dumps(results, indent=2))
    print(f"Saved subject-independent BP evaluation report to {report_path}")


if __name__ == "__main__":
    main()
