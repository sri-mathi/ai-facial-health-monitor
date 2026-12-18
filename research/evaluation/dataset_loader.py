"""Dataset loaders for UBFC-rPPG, PURE, and Aqueous Glucose NIR Spectroscopy."""

from __future__ import annotations

from pathlib import Path
import pandas as pd


def discover_ubfc_recordings(ubfc_dir: Path) -> list[dict[str, Path]]:
    records = []
    for vid in sorted(ubfc_dir.glob("**/vid.avi")):
        gt = vid.parent / "ground_truth.txt"
        if gt.exists():
            records.append({"subject_dir": vid.parent, "video": vid, "gt": gt})
    return records


def discover_pure_recordings(pure_dir: Path) -> list[dict[str, Path]]:
    return [{"subject_dir": j.parent, "gt_json": j} for j in sorted(pure_dir.glob("**/*.json"))]


def load_aqueous_nir_split(path: Path) -> tuple[pd.DataFrame, pd.Series, pd.Series]:
    if not path.exists():
        raise FileNotFoundError(f"NIR file not found: {path}")
    df = pd.read_csv(path, sep="\t", header=0, encoding="utf-16")
    # Drop trailing empty/all-NaN columns and rows with missing spectral/label values
    df = df.dropna(axis=1, how="all").dropna(axis=0, how="any")
    y_mM = pd.to_numeric(df.iloc[:, 0], errors="raise")
    cuvette = df.iloc[:, 6]
    spectra = df.iloc[:, 9:].astype(float)
    return spectra, y_mM, cuvette


def load_aqueous_nir_with_metadata(path: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    if not path.exists():
        raise FileNotFoundError(f"NIR file not found: {path}")
    df = pd.read_csv(path, sep="\t", header=0, encoding="utf-16")
    df = df.dropna(axis=1, how="all").dropna(axis=0, how="any")
    meta = df.iloc[:, :9].copy()
    meta.columns = [str(c).strip() for c in meta.columns]
    spectra = df.iloc[:, 9:].astype(float)
    return spectra, meta
