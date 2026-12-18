"""
Experimental PyTorch research pipeline for:
  1. Facial-video HbA1c (%) estimation
  2. Diabetes-risk classification (binary)
  3. NIR/Raman optical glucose concentration (mg/dL) — ONLY with spectral hardware data.

Skips cleanly if no paired dataset CSV is present in ml-research/datasets/.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler

try:
    import torch
    import torch.nn as nn
except ImportError:  # pragma: no cover
    torch = None
    nn = None


DATASET_PATH = Path(__file__).resolve().parents[1] / "datasets" / "glucose" / "glucose_research.csv"


def build_temporal_mlp(input_dim: int, is_classification: bool):
    if torch is None or nn is None:
        raise ImportError("PyTorch is required to train the glucose research model.")
    layers = [
        nn.Linear(input_dim, 64),
        nn.ReLU(),
        nn.Dropout(0.2),
        nn.Linear(64, 32),
        nn.ReLU(),
        nn.Linear(32, 1),
    ]
    if is_classification:
        layers.append(nn.Sigmoid())
    return nn.Sequential(*layers)


def main() -> None:
    parser = argparse.ArgumentParser(description="Glucose / HbA1c Research Trainer")
    parser.add_argument(
        "--target",
        choices=["hba1c", "diabetes_risk", "nir_glucose_mg_dl"],
        default="hba1c",
        help="Prediction target (kept strictly separate).",
    )
    args = parser.parse_args()

    if not DATASET_PATH.exists():
        print(
            f"[INFO] No dataset found at {DATASET_PATH}.\n"
            f"Target '{args.target}' training skipped. Never fabricate glucose values."
        )
        return

    df = pd.read_csv(DATASET_PATH)
    if "subject_id" not in df.columns or args.target not in df.columns:
        raise ValueError(f"Dataset must include 'subject_id' and '{args.target}'.")

    excluded = {"subject_id", "hba1c", "diabetes_risk", "nir_glucose_mg_dl"}
    feature_cols = [c for c in df.columns if c not in excluded]
    X = df[feature_cols].to_numpy(dtype=np.float32)
    y = df[args.target].to_numpy(dtype=np.float32)
    groups = df["subject_id"].to_numpy()

    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(splitter.split(X, y, groups=groups))

    scaler = StandardScaler()
    X_train = scaler.fit_transform(X[train_idx])
    X_test = scaler.transform(X[test_idx])

    is_clf = args.target == "diabetes_risk"
    model = build_temporal_mlp(X_train.shape[1], is_clf)
    criterion = nn.BCELoss() if is_clf else nn.L1Loss()
    optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)

    X_t = torch.tensor(X_train, dtype=torch.float32)
    y_t = torch.tensor(y[train_idx], dtype=torch.float32).unsqueeze(1)

    model.train()
    for _ in range(50):
        optimizer.zero_grad()
        loss = criterion(model(X_t), y_t)
        loss.backward()
        optimizer.step()

    model.eval()
    with torch.no_grad():
        preds = model(torch.tensor(X_test, dtype=torch.float32)).squeeze(1).numpy()
        mae = float(np.mean(np.abs(preds - y[test_idx])))
        print(f"[{args.target}] Subject-independent test MAE/loss: {mae:.4f}")


if __name__ == "__main__":
    main()

