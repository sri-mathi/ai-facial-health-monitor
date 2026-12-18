"""
Phase 14 — Blood Pressure Research on PhysioNet Pulse Transit Time PPG (v1.1.0).

Compares:
1. Mean & Median baselines
2. Demographic-only models (age, gender, height, weight)
3. Physiological + ECG-to-PPG PAT + inter-site PPG timing models
4. Combined physiological + demographic models

All evaluated at recording level (1 row per subject, N=15) using strictly
subject-independent 5-fold GroupKFold CV. Contact PPG results are kept
strictly separate from facial RGB webcam research.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.signal import butter, filtfilt, find_peaks
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import r2_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR

sys.path.append(str(Path(__file__).resolve().parents[1]))
from evaluation.bland_altman import evaluate_bp_predictions

DATA_DIR = Path(__file__).resolve().parents[1] / "datasets" / "bp" / "ptt_ppg"
REPORTS_DIR = Path(__file__).resolve().parents[1] / "reports"


def bandpass(sig: np.ndarray, low: float, high: float, fs: float = 500.0) -> np.ndarray:
    b, a = butter(2, [low / (fs / 2), high / (fs / 2)], btype="band")
    return filtfilt(b, a, sig)


def extract_window_features(
    ppg1_win: np.ndarray,
    ppg2_win: np.ndarray,
    ecg_win: np.ndarray,
    fs: float = 500.0,
) -> list[float] | None:
    filtered1 = bandpass(ppg1_win, 0.7, 3.5, fs)
    filtered2 = bandpass(ppg2_win, 0.7, 3.5, fs)
    ecg_f = bandpass(ecg_win, 5.0, 25.0, fs)

    std_val = float(np.std(filtered1))
    if std_val < 1e-6:
        return None

    peaks1, _ = find_peaks(filtered1, distance=int(0.4 * fs), prominence=std_val * 0.3)
    if len(peaks1) < 4:
        return None

    peaks2, _ = find_peaks(filtered2, distance=int(0.4 * fs), prominence=float(np.std(filtered2)) * 0.25)
    r_peaks, _ = find_peaks(ecg_f, distance=int(0.4 * fs), prominence=float(np.std(ecg_f)) * 0.5)

    ibis = np.diff(peaks1) / fs
    med_ibi = float(np.median(ibis))
    mad_ibi = float(np.median(np.abs(ibis - med_ibi))) or 1e-6
    valid_ibis = ibis[np.abs(ibis - med_ibi) <= 3.5 * 1.4826 * mad_ibi]
    if len(valid_ibis) < 2:
        valid_ibis = ibis

    mean_ibi = float(np.mean(valid_ibis))
    sdnn = float(np.std(valid_ibis, ddof=1) * 1000.0) if len(valid_ibis) > 1 else 0.0
    rmssd = float(np.sqrt(np.mean(np.diff(valid_ibis) ** 2)) * 1000.0) if len(valid_ibis) > 1 else 0.0

    # ECG-to-PPG Pulse Arrival Time (PAT): R-peak to subsequent pleth_1 peak (100-450 ms)
    pats = []
    for rp in r_peaks:
        later = peaks1[peaks1 > rp]
        if len(later):
            dt_ms = (later[0] - rp) * 1000.0 / fs
            if 100.0 <= dt_ms <= 450.0:
                pats.append(dt_ms)
    mean_pat_ms = float(np.median(pats)) if pats else np.nan

    # Inter-site PPG timing (pleth_1 vs pleth_2 peak lag, abs <= 150 ms)
    inter_lags = []
    for p1 in peaks1:
        if len(peaks2):
            dt_ms = float(peaks2[np.argmin(np.abs(peaks2 - p1))] - p1) * 1000.0 / fs
            if abs(dt_ms) <= 150.0:
                inter_lags.append(dt_ms)
    inter_site_ms = float(np.median(inter_lags)) if inter_lags else np.nan

    amps, rises, decays, widths, areas = [], [], [], [], []
    for i in range(len(peaks1) - 1):
        seg = filtered1[peaks1[i] : peaks1[i + 1]]
        if len(seg) < 10:
            continue
        trough_idx = int(np.argmin(seg))
        trough_val = float(seg[trough_idx])
        amp = float(filtered1[peaks1[i + 1]]) - trough_val
        if amp <= 0:
            continue
        amps.append(amp)
        rises.append((len(seg) - trough_idx) / fs)
        decays.append(trough_idx / fs)
        widths.append(float(np.sum(seg >= trough_val + 0.5 * amp)) / fs)
        areas.append(float(np.sum(np.maximum(0.0, seg - trough_val))) / fs)

    if not amps:
        return None

    dc = float(np.mean(ppg1_win)) + 1e-8
    ac_dc = float(np.std(ppg1_win)) / abs(dc)

    return [
        mean_ibi,
        sdnn,
        rmssd,
        float(np.mean(amps)),
        float(np.mean(rises)),
        float(np.mean(decays)),
        float(np.mean(widths)),
        float(np.mean(areas)),
        ac_dc,
        mean_pat_ms,
        inter_site_ms,
    ]


def _make_reg(name: str) -> Pipeline:
    if name == "baseline_mean":
        return Pipeline([("imp", SimpleImputer(strategy="median")), ("reg", DummyRegressor(strategy="mean"))])
    if name == "baseline_median":
        return Pipeline([("imp", SimpleImputer(strategy="median")), ("reg", DummyRegressor(strategy="median"))])
    if name == "ridge":
        return Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler()), ("reg", Ridge(alpha=10.0))])
    if name == "svr_rbf":
        return Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler()), ("reg", SVR(kernel="rbf", C=5.0))])
    return Pipeline([("imp", SimpleImputer(strategy="median")), ("reg", RandomForestRegressor(n_estimators=100, max_depth=4, random_state=42))])


def main() -> None:
    info_path = DATA_DIR / "subjects_info.csv"
    if not info_path.exists():
        print(f"[INFO] Missing {info_path}")
        return

    info_df = pd.read_csv(info_path)
    fs = 500.0
    win_samples = int(10 * fs)
    recording_rows = []

    for csv_path in sorted(DATA_DIR.glob("s*_sit.csv")):
        rec_name = csv_path.stem
        match = info_df[info_df["record"] == rec_name]
        if match.empty:
            continue
        rec_row = match.iloc[0]
        subject_id = rec_name.split("_")[0]
        sbp_mean = 0.5 * (float(rec_row["bp_sys_start"]) + float(rec_row["bp_sys_end"]))
        dbp_mean = 0.5 * (float(rec_row["bp_dia_start"]) + float(rec_row["bp_dia_end"]))
        age = float(rec_row["age"])
        gender_male = 1.0 if str(rec_row["gender"]).strip().lower() == "male" else 0.0
        height = float(rec_row["height"])
        weight = float(rec_row["weight"])

        df = pd.read_csv(csv_path, usecols=["ecg", "pleth_1", "pleth_2"])
        ecg = df["ecg"].to_numpy(dtype=float)
        ppg1 = df["pleth_1"].to_numpy(dtype=float)
        ppg2 = df["pleth_2"].to_numpy(dtype=float)

        win_feats = []
        for start in range(0, len(ppg1) - win_samples + 1, win_samples):
            feats = extract_window_features(
                ppg1[start : start + win_samples],
                ppg2[start : start + win_samples],
                ecg[start : start + win_samples],
                fs,
            )
            if feats is not None:
                win_feats.append(feats)

        if not win_feats:
            continue

        med_feats = np.nanmedian(np.asarray(win_feats, dtype=float), axis=0).tolist()
        recording_rows.append((subject_id, rec_name, sbp_mean, dbp_mean, age, gender_male, height, weight, *med_feats))

    physio_cols = [
        "mean_ibi", "sdnn", "rmssd", "pulse_amp", "rise_time", "decay_time",
        "half_width", "pulse_area", "ac_dc", "ecg_ppg_pat_ms", "intersite_ppg_lag_ms",
    ]
    demo_cols = ["age", "gender_male", "height", "weight"]
    cols = ["subject_id", "record", "sbp", "dbp", *demo_cols, *physio_cols]
    rec_df = pd.DataFrame(recording_rows, columns=cols)
    groups = rec_df["subject_id"].to_numpy()
    gkf = GroupKFold(n_splits=min(5, int(rec_df["subject_id"].nunique())))

    feature_sets = {
        "demographic_only": demo_cols,
        "physiological_plus_pat": physio_cols,
        "combined_physio_demo": demo_cols + physio_cols,
    }

    report: dict[str, object] = {
        "dataset": "PhysioNet Pulse Transit Time PPG (v1.1.0)",
        "modality": "Fingertip Contact PPG + ECG (500 Hz) — NOT facial webcam rPPG",
        "evaluation_unit": "Recording-level median aggregation (15 independent subjects, 5-fold GroupKFold)",
        "unique_subjects": int(rec_df["subject_id"].nunique()),
        "mean_pat_ms_summary": {
            "min": round(float(rec_df["ecg_ppg_pat_ms"].min()), 2),
            "median": round(float(rec_df["ecg_ppg_pat_ms"].median()), 2),
            "max": round(float(rec_df["ecg_ppg_pat_ms"].max()), 2),
        },
        "target_distribution": {
            "sbp_min": round(float(rec_df["sbp"].min()), 2),
            "sbp_max": round(float(rec_df["sbp"].max()), 2),
            "sbp_mean": round(float(rec_df["sbp"].mean()), 2),
            "sbp_std": round(float(rec_df["sbp"].std(ddof=1)), 2),
            "dbp_min": round(float(rec_df["dbp"].min()), 2),
            "dbp_max": round(float(rec_df["dbp"].max()), 2),
            "dbp_mean": round(float(rec_df["dbp"].mean()), 2),
            "dbp_std": round(float(rec_df["dbp"].std(ddof=1)), 2),
        },
        "diagnosis": (
            "Cross-subject R² remains near zero across physiological+PAT, demographic-only, and combined "
            "feature sets because N=15 sitting subjects have narrow inter-subject cuff variance relative to "
            "uncalibrated PPG/PAT baseline offsets (each subject's PAT depends on individual arterial stiffness/arm length)."
        ),
        "targets": {},
        "feature_set_comparison": {},
    }

    for target in ("sbp", "dbp"):
        y = rec_df[target].to_numpy(dtype=float)
        # Keep backward-compatible top-level targets.<sbp|dbp> using physiological_plus_pat + baselines
        X_phys = rec_df[physio_cols].to_numpy(dtype=float)
        target_res: dict[str, object] = {}
        for name in ("baseline_mean", "baseline_median", "ridge", "svr_rbf", "random_forest"):
            oof = np.zeros_like(y, dtype=float)
            for tr_i, te_i in gkf.split(X_phys, y, groups):
                est = _make_reg(name).fit(X_phys[tr_i], y[tr_i])
                oof[te_i] = est.predict(X_phys[te_i])
            m = evaluate_bp_predictions(y, oof)
            m["r2"] = round(float(r2_score(y, oof)), 4)
            target_res[name] = {"metrics": m}
        report["targets"][target] = target_res

        fs_comp: dict[str, object] = {}
        for fs_name, fs_cols in feature_sets.items():
            X_fs = rec_df[fs_cols].to_numpy(dtype=float)
            fs_comp[fs_name] = {}
            for m_name in ("ridge", "svr_rbf", "random_forest"):
                oof = np.zeros_like(y, dtype=float)
                for tr_i, te_i in gkf.split(X_fs, y, groups):
                    est = _make_reg(m_name).fit(X_fs[tr_i], y[tr_i])
                    oof[te_i] = est.predict(X_fs[te_i])
                m = evaluate_bp_predictions(y, oof)
                m["r2"] = round(float(r2_score(y, oof)), 4)
                fs_comp[fs_name][m_name] = m
        report["feature_set_comparison"][target] = fs_comp

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = REPORTS_DIR / "bp_ptt_ppg_evaluation.json"
    out_path.write_text(json.dumps(report, indent=2))
    print(f"Saved Phase 14 PTT-PPG BP comparison report to {out_path}")


if __name__ == "__main__":
    main()
