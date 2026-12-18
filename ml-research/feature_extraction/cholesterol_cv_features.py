"""
OpenCV HSV and CIE Lab color analysis on eyelid/periocular ROIs
for experimental yellowish candidate-region detection (xanthelasma research).

Note: Xanthelasma visual candidate detection does NOT determine serum
Total, LDL, or HDL cholesterol concentration.
"""

from __future__ import annotations

import cv2
import numpy as np


def analyze_eyelid_yellowish_candidates(roi_bgr: np.ndarray) -> dict[str, float | bool]:
    """
    Analyze an eyelid/periocular BGR crop using HSV and CIE Lab color spaces
    to quantify yellowish candidate-region pixel ratio and mean Lab b* chrominance.
    """
    if roi_bgr is None or roi_bgr.size == 0:
        return {
            "roi_valid": False,
            "yellow_candidate_ratio": 0.0,
            "mean_lab_b": 0.0,
        }

    hsv = cv2.cvtColor(roi_bgr, cv2.COLOR_BGR2HSV)
    lab = cv2.cvtColor(roi_bgr, cv2.COLOR_BGR2LAB)

    # OpenCV HSV: H in [0, 180], S in [0, 255], V in [0, 255]
    # Yellow-tan hue band ~ [15, 35], moderate-to-high saturation
    h, s, v = cv2.split(hsv)
    _, _, b_chan = cv2.split(lab)

    # OpenCV Lab b* is shifted by +128 (neutral=128, yellow > 146)
    yellow_mask = ((h >= 15) & (h <= 35) & (s >= 50) & (v >= 60) & (b_chan >= 146)).astype(
        np.uint8
    ) * 255
    kernel = np.ones((3, 3), np.uint8)
    opened = cv2.morphologyEx(yellow_mask, cv2.MORPH_OPEN, kernel)
    cleaned = cv2.morphologyEx(opened, cv2.MORPH_CLOSE, kernel)
    num_labels, _ = cv2.connectedComponents(cleaned)
    ratio = float(np.mean(cleaned > 0))
    mean_lab_b = float(np.mean(b_chan) - 128.0)

    return {
        "roi_valid": True,
        "yellow_candidate_ratio": round(ratio, 4),
        "candidate_region_count": max(0, int(num_labels) - 1),
        "mean_lab_b": round(mean_lab_b, 2),
    }

