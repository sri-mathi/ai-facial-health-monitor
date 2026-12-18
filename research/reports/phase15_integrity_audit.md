# Phase 15 — Research Integrity, Data Collection Validation & Deployment Readiness Audit

**Project:** AI Facial Health Monitor (Experimental Research Prototype — Not a Certified Medical Device)

---

## 1. Scientific Validity Audit
- **Group-Level & Subject-Level Splitting:**
  - **Blood Glucose (Aqueous NIR, `doi:10.18710/NSHFAK`):** `research/evaluation/glucose_evaluator.py` combines `CalibrationData.txt` (252) + `ValidationData.txt` (114) = 366 samples and runs **Leave-One-Cuvette-Out** (`LeaveOneGroupOut` over cuvettes `2, 3, 4`) with inner cuvette-grouped CV for PLSR component selection. The official `CalibrationData -> ValidationData` file split (which shares cuvettes `2, 3, 4`) is kept strictly separate as a reproduction benchmark.
  - **Blood Pressure (PhysioNet PTT-PPG v1.1.0):** `ml-research/training/train_ptt_ppg_bp.py` aggregates window features to **one median vector per recording** (`N=15` independent sitting subjects) and evaluates under 5-fold subject-independent `GroupKFold`. Overlapping windows are never treated as independent observations.
- **Preprocessing Leakage Check:**
  - `preprocess_nir` applies per-sample SNV + Savitzky–Golay 1st derivative (zero cross-sample statistics). `StandardScaler`, `PCA`, `PLSRegression`, `Ridge`, and `SVR` are encapsulated inside `sklearn.pipeline.Pipeline` and fit exclusively on training folds. *(Note: the 2D PCA scatter coordinates in `deep_investigation.pca_points` are computed across all 366 samples solely for descriptive visualization, not for model training.)*
  - `train_ptt_ppg_bp.py` fits `SimpleImputer` and `StandardScaler` exclusively inside `Pipeline` on training folds.
- **Model Export Thresholds:**
  - `ml-research/training/export_models.py` blocks export when `passed_evaluation=False`. Neither Aqueous Glucose NIR (`R² = 0.3289`–`0.4521` under leak-free cuvette CV < `0.5` gate) nor PTT-PPG BP (`R² <= 0.0012` on physiological+PAT) met export criteria; `ml-research/models/` contains zero placeholder weights.
- **Small Sample & Modality Limitations:**
  - PhysioNet PTT-PPG (`N=15` subjects) is 500 Hz fingertip contact PPG + ECG, **not** facial RGB webcam rPPG.
  - DataverseNO Aqueous NIR (`N=366` across 3 cuvettes, 0–900.9 mg/dL PBS mixtures with interferents) is NIR absorption spectroscopy, **not** human blood or RGB webcam video.

---

## 2. Paired Facial Data Collection & Pre-Submission Quality Checklist
- **Schema & RLS (`supabase/migrations/0002_paired_research_data.sql`):**
  - Enforces `consent_confirmed = true`, pseudonymous `participant_code`, authenticated `user_id` ownership via Row-Level Security (`select`, `insert`, `delete` restricted to `auth.uid() = user_id`), and `raw_video_stored: false` in `device_metadata`.
- **Pre-Submission Quality Checklist (`frontend/services/pairedCollectionService.ts` & `frontend/app/collect/page.tsx`):**
  - `validatePairedCollectionQuality` checks 9 criteria before submission: explicit consent + participant code, face detection lock, ROI visibility (`>= 3/6`), lighting stability (`Good` or `Moderate`), webcam FPS (`>= 10 FPS`), recording duration (`>= 20s`), signal quality (`SQI >= 35%`), reference measurement completeness + physiological bounds, and timestamp consistency (`<= 15 min` delta).
  - Unsuitable, incomplete, or unauthenticated submissions are rejected with explicit reasons.

---

## 3. Research Dashboard Integrity
- `/dashboard` (`HealthParameterCard.tsx`, `ResearchValidationSection.tsx`) and `/research` (`frontend/app/research/page.tsx`) separate:
  1. **Live webcam-derived features:** Heart Rate BPM (POS/CHROM/ICA + SQI), BP Pulse Morphology Index (PMI) & HRV, 6-ROI RGB perfusion features, and bilateral eyelid HSV/CIELAB `b*` features.
  2. **Offline contact-sensor research:** PhysioNet PTT-PPG v1.1.0 (`N=15`, `SBP SVR MAE=9.525 mmHg`, `R²=0.0012`).
  3. **Offline spectroscopy research:** DataverseNO Aqueous NIR (`N=366`, Leave-One-Cuvette-Out `SVR MAE=206.631 mg/dL`, `R²=0.3289`).
  4. **Clinical measurements unavailable:** SBP/DBP (mmHg), Blood Glucose (mg/dL / HbA1c %), and Serum Lipids (Total/LDL/HDL) are never fabricated.

---

## 4. Single-Command Reproducibility
Run from repository root:
```bash
python3 research/evaluation/run_all.py
```
This regenerates:
- `ml-research/reports/bp_ptt_ppg_evaluation.json`
- `ml-research/reports/glucose_nir_evaluation.json`
- `research/reports/dataset_validation.json`
- `research/reports/heart_rate_report.json`
- `research/reports/glucose_report.json`
- `research/reports/validation_summary.json` (with `software_versions`, `dataset_versions`, `evaluation_protocols`, and `model_artifacts`)
- `research/reports/validation_summary.csv` & `research/reports/validation_report.md`
- `research/reports/plots/*.svg` (`glucose_nir_pred_vs_actual.svg`, `glucose_nir_residuals.svg`, `glucose_nir_pca.svg`, `glucose_nir_cuvette_spectra.svg`)
- Synced `frontend/data/*.json`

---

## 5. Deployment Readiness Checklist
- [x] **Secrets & Datasets Excluded:** `.gitignore` excludes `.env*`, `*.pem`, `*.key`, `research/datasets/`, `research/rPPG-Toolbox/`, `ml-research/datasets/{bp/ptt_ppg,glucose/aqueous_nir,cholesterol/raman_lipids}/`, and `*.pkl`/`*.onnx`/`*.pt`. Verified via `git ls-files` (zero tracked secrets or raw datasets).
- [x] **CORS Restricted:** `backend/main.py` parses `ALLOWED_ORIGIN` env var (`allow_methods=["GET"]`, `allow_credentials=False`).
- [x] **Path Safety & Error Handling:** `load_safe_report` whitelists `ALLOWED_REPORTS` and resolves against `REPORTS_DIR` (verified by `test_blocks_arbitrary_file_access`).
- [x] **Health Endpoint:** `GET /health` returns service status, available report count, and research disclaimer.
- [x] **Database Migrations:** Documented in `supabase/migrations/0001_initial_schema.sql` and `0002_paired_research_data.sql` with RLS enabled.
- [x] **Production Build:** `cd frontend && npm run build` succeeds (12 static routes, zero dataset/participant leakage in bundle).

---

## 6. Verified Test Results & Remaining Unresolved Blockers
- `python3 research/evaluation/run_all.py`: **passed (exit code 0)**.
- `python3 -m unittest discover -s research/tests -v`: **4/4 passed**.
- `python3 -m unittest discover -s backend/tests -v`: **6/6 passed**.
- `cd frontend && npx tsc --noEmit`: **0 errors**.
- `cd frontend && npm test`: **11/11 test files, 34/34 tests passed** (including 5 new `phase15Collection.test.ts` cases).
- `cd frontend && npm run build`: **passed (exit code 0)**.

**Unresolved Research Blockers (External Data Access):**
1. **UBFC-rPPG & PURE** require manual Google Drive / TU Ilmenau academic access placement into `research/datasets/hr/`.
2. **Paired Facial-Video + Cuff BP** (BP4D+, VitalVideos, CLBP-400) requires institutional EULA approval or prospective collection via `/collect`.
3. **Paired RGB + Lab HbA1c / Serum Lipid Panels** are not available as open-access RGB webcam datasets.

