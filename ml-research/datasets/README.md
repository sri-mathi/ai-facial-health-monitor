# Datasets Directory (Offline ML Research)

> **Important:** Do **not** fabricate blood-pressure, glucose, or cholesterol labels. Synthetic signals may only be used for software unit testing, never as clinical validation.

## Availability Summary (Open-Source vs. Restricted Access)

1. **Heart Rate (rPPG — Phase 3):**
   - Open-source facial-video + PPG/HR datasets such as **UBFC-rPPG** and **PURE** can be used for offline rPPG BPM benchmarking.
   - Neither UBFC-rPPG nor PURE includes blood pressure, blood glucose, or lipid-panel labels.

2. **Blood Pressure (Phase 4 — `bp_features.csv`):**
   - Paired facial-video + reference BP datasets (**VIPL-HR**, **MMSE-HR / BP4D+**) require institutional/researcher EULA approval and manual download (not anonymous auto-download).
   - Open-source **MIMIC-III/IV Waveform** and **VitalDB** (PhysioNet) contain finger PPG + arterial BP, but **not** facial RGB video.
   - Expected CSV columns for `ml-research/training/train_bp_models.py`:
     - `subject_id`, `sbp`, `dbp`, plus extracted rPPG morphology & AC/DC columns (`ml-research/preprocessing/bp_features.py`).

3. **Blood Glucose / HbA1c (Phase 5 — `glucose_research.csv`):**
   - Ordinary RGB webcam rPPG **cannot** directly measure blood glucose concentration (mg/dL).
   - `ml-research/training/train_glucose_research.py` keeps `hba1c` (%), `diabetes_risk` (binary), and `nir_glucose_mg_dl` (mg/dL, requiring NIR/Raman optical hardware) as strictly separate targets.

4. **Cholesterol (Phase 6 — `cholesterol_spectra.csv`):**
   - Ordinary RGB facial video **cannot** directly measure cholesterol.
   - Requires NIR, Raman, or diffuse reflectance optical spectra paired with laboratory lipid-panel measurements (`total_cholesterol`, `ldl_cholesterol`, `hdl_cholesterol` kept strictly separate).
   - Expected CSV columns for `ml-research/training/train_cholesterol_models.py`:
     - `subject_id`, one or more of `total_cholesterol`, `ldl_cholesterol`, `hdl_cholesterol`, and wavelength spectral intensity columns.
