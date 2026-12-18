"""
Unified data loaders for MATLAB (.mat), CSV, and WFDB physiological/spectral formats.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pandas as pd
from scipy.io import loadmat

try:
    import wfdb
except ImportError:  # pragma: no cover
    wfdb = None


def load_csv_dataset(path: Path, **kwargs: Any) -> pd.DataFrame:
    if not path.exists():
        raise FileNotFoundError(f"CSV file not found: {path}")
    return pd.read_csv(path, **kwargs)


def load_matlab_dataset(path: Path) -> dict[str, Any]:
    if not path.exists():
        raise FileNotFoundError(f"MATLAB .mat file not found: {path}")
    raw = loadmat(str(path))
    return {k: v for k, v in raw.items() if not k.startswith("__")}


def load_wfdb_record(record_path_no_ext: Path) -> dict[str, Any]:
    if wfdb is None:
        raise ImportError(
            "wfdb package is not installed. Install with `pip install wfdb` to read WFDB records."
        )
    rec = wfdb.rdrecord(str(record_path_no_ext))
    return {
        "signals": rec.p_signal,
        "fs": rec.fs,
        "sig_name": rec.sig_name,
        "units": rec.units,
    }

