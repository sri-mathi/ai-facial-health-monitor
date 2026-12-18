"""
Optical spectroscopy preprocessing (SNV, Savitzky-Golay smoothing/derivative)
for experimental Total, LDL, and HDL cholesterol research.

Ordinary RGB webcam video does NOT directly measure cholesterol; this module
expects NIR, Raman, or diffuse reflectance spectral arrays.
"""

from __future__ import annotations

import numpy as np
from scipy.signal import savgol_filter


def apply_snv(spectra: np.ndarray) -> np.ndarray:
    """
    Standard Normal Variate (SNV) normalization per spectrum row (shape: [N, W]).
    Removes multiplicative scatter effects in NIR/diffuse reflectance spectra.
    """
    mean = np.mean(spectra, axis=1, keepdims=True)
    std = np.std(spectra, axis=1, keepdims=True) + 1e-8
    return (spectra - mean) / std


def preprocess_optical_spectra(
    spectra: np.ndarray,
    window_length: int = 11,
    polyorder: int = 2,
    deriv: int = 1,
) -> np.ndarray:
    """
    Apply SNV normalization followed by Savitzky-Golay derivative smoothing.
    """
    if spectra.ndim != 2 or spectra.shape[1] < window_length:
        raise ValueError(
            f"Expected 2D spectra with >= {window_length} wavelength bins."
        )
    snv = apply_snv(spectra)
    return savgol_filter(
        snv,
        window_length=window_length,
        polyorder=polyorder,
        deriv=deriv,
        axis=1,
    )

