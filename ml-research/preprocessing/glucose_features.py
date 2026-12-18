"""
Temporal facial RGB & rPPG feature extraction for experimental HbA1c and
diabetes-risk research. Ordinary RGB webcam rPPG does NOT measure blood glucose
concentration (mg/dL); direct optical glucose sensing requires NIR/Raman hardware.
"""

from __future__ import annotations

import numpy as np
from scipy.stats import kurtosis, skew
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler


def extract_glucose_research_features(
    filtered_pulse: np.ndarray,
    raw_rgb: np.ndarray,
) -> dict[str, float]:
    """
    Extract temporal waveform statistics and skin-chromophore ratios
    for offline HbA1c / diabetes-risk research datasets.
    """
    if len(filtered_pulse) < 30 or len(raw_rgb) < 30:
        raise ValueError("Insufficient samples for temporal feature extraction.")

    r_mean = float(np.mean(raw_rgb[:, 0])) + 1e-8
    g_mean = float(np.mean(raw_rgb[:, 1])) + 1e-8
    b_mean = float(np.mean(raw_rgb[:, 2])) + 1e-8

    pulse_std = float(np.std(filtered_pulse))
    pulse_skew = float(skew(filtered_pulse)) if pulse_std > 1e-8 else 0.0
    pulse_kurt = float(kurtosis(filtered_pulse)) if pulse_std > 1e-8 else 0.0

    # Spectral entropy of normalized power spectrum
    fft_pow = np.abs(np.fft.rfft(filtered_pulse)) ** 2
    pow_sum = float(np.sum(fft_pow)) + 1e-12
    probs = fft_pow / pow_sum
    spectral_entropy = float(-np.sum(probs * np.log2(probs + 1e-12)))

    return {
        "r_g_ratio": r_mean / g_mean,
        "b_g_ratio": b_mean / g_mean,
        "pulse_std": pulse_std,
        "pulse_skewness": pulse_skew,
        "pulse_kurtosis": pulse_kurt,
        "spectral_entropy": spectral_entropy,
    }


def run_exploratory_pca(feature_matrix: np.ndarray, n_components: int = 3) -> dict[str, object]:
    """
    Exploratory PCA on normalized optical feature matrices (for offline analysis).
    """
    k = min(n_components, feature_matrix.shape[0], feature_matrix.shape[1])
    scaled = StandardScaler().fit_transform(feature_matrix)
    pca = PCA(n_components=k, random_state=42)
    projected = pca.fit_transform(scaled)
    return {
        "n_components": k,
        "explained_variance_ratio": [round(float(x), 4) for x in pca.explained_variance_ratio_],
        "projected_shape": list(projected.shape),
    }

