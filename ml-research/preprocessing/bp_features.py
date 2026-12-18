"""
rPPG Morphology, AC/DC, and Pulse Rate Variability (PRV) feature extraction
for experimental Blood Pressure (SBP / DBP) research.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import find_peaks


def extract_bp_features(
    filtered_pulse: np.ndarray,
    raw_rgb: np.ndarray,
    sample_rate_hz: float = 30.0,
) -> dict[str, float]:
    """
    Extract physiological and morphological features from a filtered rPPG pulse
    waveform (shape: [N]) and corresponding raw RGB ROI means (shape: [N, 3]).
    """
    if len(filtered_pulse) < int(sample_rate_hz * 5):
        raise ValueError("Signal too short for BP morphology feature extraction.")

    peaks, _ = find_peaks(
        filtered_pulse,
        distance=max(1, int(0.35 * sample_rate_hz)),
        prominence=np.std(filtered_pulse) * 0.25,
    )

    if len(peaks) < 3:
        raise ValueError("Insufficient systolic peaks detected.")

    ibis = np.diff(peaks) / sample_rate_hz
    mean_ibi = float(np.mean(ibis))
    sdnn_ms = float(np.std(ibis, ddof=1) * 1000.0) if len(ibis) > 1 else 0.0
    rmssd_ms = (
        float(np.sqrt(np.mean(np.diff(ibis) ** 2)) * 1000.0)
        if len(ibis) > 1
        else 0.0
    )

    # Beat-level morphology (crest time, pulse amplitude, 50% pulse width)
    crest_times: list[float] = []
    amplitudes: list[float] = []
    half_widths: list[float] = []

    for i in range(len(peaks) - 1):
        p_curr = peaks[i]
        p_next = peaks[i + 1]
        seg = filtered_pulse[p_curr:p_next]
        if len(seg) < 4:
            continue
        trough_rel = int(np.argmin(seg))
        trough_val = float(seg[trough_rel])
        peak_val = float(filtered_pulse[p_next])
        amp = peak_val - trough_val
        if amp <= 0:
            continue
        amplitudes.append(amp)
        crest_times.append((len(seg) - trough_rel) / sample_rate_hz)
        half_level = trough_val + 0.5 * amp
        half_widths.append(float(np.sum(seg >= half_level)) / sample_rate_hz)

    # AC/DC characteristics per RGB channel
    dc = np.mean(raw_rgb, axis=0) + 1e-8
    ac = np.std(raw_rgb, axis=0)
    ac_dc = ac / dc

    return {
        "mean_ibi_sec": mean_ibi,
        "sdnn_ms": sdnn_ms,
        "rmssd_ms": rmssd_ms,
        "mean_pulse_amp": float(np.mean(amplitudes)) if amplitudes else 0.0,
        "mean_crest_time_sec": float(np.mean(crest_times)) if crest_times else 0.0,
        "mean_half_width_sec": float(np.mean(half_widths)) if half_widths else 0.0,
        "ac_dc_r": float(ac_dc[0]),
        "ac_dc_g": float(ac_dc[1]),
        "ac_dc_b": float(ac_dc[2]),
    }

