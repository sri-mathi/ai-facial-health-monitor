# Research Methodology

See also [dataset_availability_report.md](../ml-research/reports/dataset_availability_report.md).

## 1. Heart Rate (rPPG)
- **ROIs:** MediaPipe Face Landmarker forehead, left cheek, and right cheek.
- **Signal Processing:** Uniform 30 Hz resampling, POS & CHROM projections, moving-average detrending, 0.7–3.5 Hz zero-phase Butterworth bandpass, Hann-windowed Radix-2 FFT with parabolic peak interpolation, and SQI gating.

## 2. Blood Pressure (Experimental Morphology + ML)
- **Features:** Systolic rise time, diastolic decay time, pulse amplitude, half-width, pulse area, IBI, SDNN/RMSSD, dicrotic notch detection rate, AC/DC RGB ratios, and dimensionless Pulse Morphology Index (PMI).
- **Models:** Random Forest, XGBoost, and SVR trained separately for SBP and DBP with subject-independent `GroupShuffleSplit`.

## 3. Blood Glucose (Optical & Spectroscopy Research)
- **Webcam Features:** Mean R/G/B, G/R, B/G, pulse amplitude, RMSSD, SQI, and green perfusion index.
- **Spectroscopy:** Separate NIR/Raman pipeline; RGB webcam features are never combined with spectroscopy weights or used to fabricate mg/dL readings.

## 4. Cholesterol (Eyelid CV & Lipid Spectroscopy)
- **Computer Vision:** Eyelid/periocular ROI extraction with HSV and CIE Lab yellowish candidate-region analysis (does not determine serum cholesterol).
- **Spectroscopy:** Separate SNV + Savitzky-Golay + PLSR/SVR/RF/XGBoost pipeline for Total, LDL, and HDL targets.

