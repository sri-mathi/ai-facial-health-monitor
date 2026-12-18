# Modality Compatibility Report — Phase 8B

## 1. Blood Pressure: Fingertip PPG vs. Facial Webcam rPPG
- **Offline Dataset Used:** PhysioNet *Pulse Transit Time PPG* (`pulse-transit-time-ppg/1.1.0/`) — contact fingertip/wrist PPG + ECG + cuff SBP/DBP across sitting, walking, and running sessions.
- **Modality Differences:**
  - Contact PPG uses active LED transmissive/reflective illumination with high SNR and direct mechanical pressure coupling.
  - Facial webcam rPPG uses ambient reflected RGB light across forehead/cheek skin (~0.01–0.1% pulsatile modulation), with lower SNR, motion artifacts, and no direct arterial pressure calibration.
- **Compatibility Rule:** Models trained on fingertip PPG **must NOT** be assumed to work directly on webcam rPPG signals. In this project, fingertip PPG models are evaluated and reported strictly as **offline PPG benchmark results**, while the live webcam dashboard reports only extracted pulse morphology features and the dimensionless Pulse Morphology Index (PMI).

## 2. Blood Glucose: NIR/Raman Spectroscopy vs. RGB Webcam
- **Offline Dataset Used:** DataverseNO *Aqueous Glucose NIR Spectroscopy* (`doi:10.18710/NSHFAK`).
- **Modality Differences:**
  - NIR spectroscopy measures narrowband vibrational overtone absorption (e.g., 900–1700 nm) sensitive to O–H / C–H glucose bonds in aqueous solutions.
  - Ordinary RGB webcams capture broad 400–700 nm bands dominated by hemoglobin, melanin, and ambient lighting.
- **Compatibility Rule:** NIR spectroscopy weights are **never** transferred to the RGB webcam pipeline. Live webcam displays computed RGB/perfusion research features only.

## 3. Cholesterol: Raman Lipid Spectroscopy vs. Facial Computer Vision
- **Offline Dataset Used:** RODBUK *Raman Spectroscopy of Lipids* (`doi:10.57903/UJ/VQDUMD`).
- **Modality Differences:**
  - Raman lipid spectra capture molecular vibrational shifts (cm⁻¹) of pure/selected lipid species.
  - Facial eyelid computer vision (HSV/CIE Lab yellowish candidate analysis) detects superficial skin color patterns only and does **not** measure serum Total, LDL, or HDL cholesterol.
- **Compatibility Rule:** Raman lipid classification/spectral analysis and facial eyelid CV remain strictly independent pipelines.

