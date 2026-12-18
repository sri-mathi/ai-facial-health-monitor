"""
Phase 8B — Offline Blood Pressure (SBP & DBP) training and evaluation
on PhysioNet Pulse Transit Time PPG (contact fingertip PPG, 500 Hz).

IMPORTANT: Fingertip PPG and facial webcam rPPG are different modalities.
Models trained here are benchmarked offline and NOT assumed to work on webcam rPPG.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.signal import butter, filtfilt, find_peaks
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

sys.path.append(str(Path(__file__).resolve().parents[1]))
from evaluation.bland_altman import evaluate_bp_predictions

DATA_DIR = Path(__file__).resolve().parents[1] / "datasets" / "bp" / "ptt_ppg"
REPORTS_DIR = Path(__file__).resolve().parents[1] / "reports"


def bandpass_ppg(sig: np.ndarray, fs: float = 500.0) -> np.ndarray:
    b, a = butter(2, [0.7 / (fs / 2), 3.5 / (fs / 2)], btype="band")
    return filtfilt(b, a, sig)


def extract_window_features(ppg_win: np.ndarray, fs: float = 500.0) -> list[float] | None:
    filtered = bandpass_ppg(ppg_win, fs)
    std_val = float(np.std(filtered))
    if std_val < 1e-6:
        return None

    peaks, _ = find_peaks(filtered, distance=int(0.35 * fs), prominence=std_val * 0.3)
    if len(peaks) < 4:
        return None

    ibis = np.diff(peaks) / fs
    mean_ibi = float(np.mean(ibis))
    sdnn = float(np.std(ibis, ddof=1) * 1000.0) if len(ibis) > 1 else 0.0
    rmssd = float(np.sqrt(np.mean(np.diff(ibis) ** 2)) * 1000.0) if len(ibis) > 1 else 0.0

    amps, rises, widths, areas = [], [], [], []
    for i in range(len(peaks) - 1):
        seg = filtered[peaks[i] : peaks[i + 1]]
        if len(seg) < 10:
            continue
        trough_idx = int(np.argmin(seg))
        trough_val = float(seg[trough_idx])
        amp = float(filtered[peaks[i + 1]]) - trough_val
        if amp <= 0:
            continue
        amps.append(amp)
        rises.append((len(seg) - trough_idx) / fs)
        widths.append(float(np.sum(seg >= trough_val + 0.5 * amp)) / fs)
        areas.append(float(np.sum(np.maximum(0.0, seg - trough_val))) / fs)

    if not amps:
        return None

    dc = float(np.mean(ppg_win)) + 1e-8
    ac_dc = float(np.std(ppg_win)) / abs(dc)

    return [
        mean_ibi,
        sdnn,
        rmssd,
        float(np.mean(amps)),
        float(np.mean(rises)),
        float(np.mean(widths)),
        float(np.mean(areas)),
        ac_dc,
    ]


def main() -> None:
    info_path = DATA_DIR / "subjects_info.csv"
    if not info_path.exists():
        print(f"[INFO] Missing {info_path}")
        return

    info_df = pd.read_csv(info_path)
    rows = []
    fs = 500.0
    win_samples = int(10 * fs)

    for csv_path in sorted(DATA_DIR.glob("s*_sit.csv")):
        rec_name = csv_path.stem
        match = info_df[info_df["record"] == rec_name]
        if match.empty:
            continue
        rec_row = match.iloc[0]
        subject_id = rec_name.split("_")[0]
        sbp = float(rec_row["bp_sys_start"])
        dbp = float(rec_row["bp_dia_start"])

        df = pd.read_csv(csv_path, usecols=["pleth_1"])
        ppg = df["pleth_1"].to_numpy(dtype=float)

        for start in range(0, len(ppg) - win_samples + 1, win_samples):
            feats = extract_window_features(ppg[start : start + win_samples], fs)
            if feats is not None:
                rows.append((subject_id, sbp, dbp, *feats))

    if len(rows) < 10:
        print("[INFO] Not enough valid PPG windows extracted.")
        return

    cols = [
        "subject_id", "sbp", "dbp",
        "mean_ibi", "sdnn", "rmssd", "pulse_amp",
        "rise_time", "half_width", "pulse_area", "ac_dc",
    ]
    feat_df = pd.DataFrame(rows, columns=cols)
    feature_names = cols[3:]
    X = feat_df[feature_names].to_numpy(dtype=float)
    groups = feat_df["subject_id"].to_numpy()

    splitter = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=42)
    train_idx, test_idx = next(splitter.split(X, groups=groups))

    models = {
        "random_forest": RandomForestRegressor(n_estimators=150, random_state=42),
        "svr_rbf": make_pipeline(StandardScaler(), SVR(kernel="rbf", C=10.0)),
        "gradient_boosting": GradientBoostingRegressor(n_estimators=120, random_state=42),
    }

    report: dict[str, object] = {
        "dataset": "PhysioNet Pulse Transit Time PPG (v1.1.0)",
        "modality": "Fingertip Contact PPG (500 Hz) — NOT facial webcam rPPG",
        "total_windows": int(len(feat_df)),
        "unique_subjects": int(feat_df["subject_id"].nunique()),
        "train_subjects": sorted(set(groups[train_idx].tolist())),
        "test_subjects": sorted(set(groups[test_idx].tolist())),
        "targets": {},
    }

    for target in ("sbp", "dbp"):
        y = feat_df[target].to_numpy(dtype=float)
        X_train, X_test = X[train_idx], X[test_idx]
        y_train, y_test = y[train_idx], y[test_idx]

        target_res = {}
        for name, model in models.items():
            model.fit(X_train, y_train)
            preds = model.predict(X_test)
            metrics = evaluate_bp_predictions(y_test, preds)
            metrics["r2"] = round(float(r2_score(y_test, preds)), 3)
            target_res[name] = {
                "metrics": metrics,
                "bland_altman_points": [
                    {
                        "mean": round(float((yt + yp) / 2), 2),
                        "diff": round(float(yp - yt), 2),
                    }
                    for yt, yp in zip(y_test[:40], preds[:40])
                ],
            }
        report["targets"][target] = target_res

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = REPORTS_DIR / "bp_ptt_ppg_evaluation.json"
    out_path.write_text(json.dumps(report, indent=2))
    print(f"Saved BP PPG evaluation report to {out_path}")


if __name__ == "__main__":
    main()

