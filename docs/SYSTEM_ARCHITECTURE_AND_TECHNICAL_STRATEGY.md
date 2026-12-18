# AI Facial Health Monitor — System Architecture & Technical Strategy

> **Research Prototype Disclaimer:** AI Facial Health Monitor is an experimental research prototype exploring remote photoplethysmography (rPPG), computer vision, signal processing, and optical biomarker modeling. It is **not** a certified medical device and must not be used for clinical diagnosis or treatment.

---

## 1. Abstract
AI Facial Health Monitor is a browser-first web platform that investigates non-contact physiological and optical feature extraction from standard webcam video. Using MediaPipe Face Landmarker and HTML5 Canvas processing, the system extracts timestamped RGB time series from multiple facial regions of interest (ROIs) locally in the user's browser. A real-time rPPG pipeline (POS, CHROM, experimental FastICA, Butterworth bandpass filtering, Radix-2 FFT, MAD-filtered IBI peak detection, and Signal Quality Index gating) estimates resting Heart Rate (BPM). Simultaneously, dedicated research modules compute pulse-waveform morphology features (Blood Pressure), 6-ROI RGB/perfusion statistics (Blood Glucose), and lighting-normalized HSV/CIELAB eyelid color/texture analysis (Cholesterol), while offline Python pipelines benchmark open-access contact-PPG and NIR spectroscopy datasets under strict modality separation.

---

## 2. Problem Statement
Non-contact health screening from consumer cameras is widely marketed, yet frequently conflates genuinely measurable cardiovascular pulsations (heart rate via rPPG) with biochemical analytes (blood glucose, serum lipids) or uncalibrated cuffless blood pressure. This project addresses both the engineering challenge of robust in-browser rPPG signal extraction and the scientific challenge of enforcing strict modality separation, subject-independent validation, and honest reporting of unavailable clinical models.

---

## 3. Objectives
1. **Implemented:** Real-time browser-local webcam capture, MediaPipe 468-landmark tracking, multi-ROI RGB extraction, and SQI-gated rPPG Heart Rate estimation.
2. **Implemented (Feature Level):** Real-time extraction of Blood Pressure pulse morphology features (`BpMorphologyFeatures`), 6-ROI Blood Glucose optical/temporal features (`GlucoseTemporalFeatures`), and Cholesterol eyelid HSV/CIELAB candidate-region features (`EyeRegionColorAnalysis`).
3. **Implemented (Offline Benchmarks):** Reproducible Python training and evaluation pipelines using `sklearn.pipeline.Pipeline` and subject/cuvette-independent `GroupShuffleSplit` / `GroupKFold` on open-access PhysioNet PTT-PPG and DataverseNO Aqueous Glucose NIR datasets.
4. **Implemented (Governance):** Privacy-first local video processing, Supabase PostgreSQL with Row Level Security (RLS), and an optional pseudonymous paired-data collection workflow (`/collect`).

---

## 4. Existing Research and Literature Review
- **rPPG Heart Rate:** Plane-Orthogonal-to-Skin (POS; Wang et al., *IEEE TBME*, 2017) and Chrominance-based rPPG (CHROM; De Haan & Jeanne, *IEEE TBME*, 2013) separate pulsatile hemoglobin absorption from specular/motion artifacts; Independent Component Analysis (FastICA; Poh et al., *Optics Express*, 2010) provides an unsupervised blind-source alternative.
- **Cuffless Blood Pressure:** Pulse morphology features (crest time, pulse width, dicrotic notch, HRV) correlate weakly-to-moderately with arterial stiffness and BP, but uncalibrated single-site PPG models fail to generalize across subjects without individual calibration or Pulse Transit Time (PTT).
- **Non-Invasive Glucose & Lipids:** Ordinary 400–700 nm RGB webcams cannot directly sense glucose or serum cholesterol. Direct optical sensing requires Near-Infrared (NIR) or Raman spectroscopy (e.g., DataverseNO `doi:10.18710/NSHFAK`), while facial RGB/eyelid CV is restricted to exploratory HbA1c/risk or xanthelasma candidate-region research.

---

## 5. System Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        Browser (Next.js 16 + TypeScript)                   │
│                                                                            │
│  [getUserMedia 640x480@30] ─► [MediaPipe FaceLandmarker] ─► [468 Landmarks]│
│                                      │                                     │
│             ┌────────────────────────┼────────────────────────┐            │
│             ▼                        ▼                        ▼            │
│   [3-ROI Forehead/Cheeks]     [6-ROI Facial Grid]     [Eyelid ROIs]        │
│             │                        │                        │            │
│             ▼                        ▼                        ▼            │
│  [Resample 30Hz + Detrend]   [5s Window Aggregation]  [Luma Norm + HSV/Lab]│
│  [Bandpass 0.7–3.5 Hz]       [RGB Ratios & Perfusion] [4-CC Candidates]    │
│   ├─► POS / CHROM / ICA       │                        │                   │
│   ├─► FFT + Filtered IBI      │                        │                   │
│   └─► SQI Gate -> HR (BPM)    │                        │                   │
│             │                 │                        │                   │
│             ▼                 ▼                        ▼                   │
│      [Blood Pressure]  [Blood Glucose]          [Cholesterol]              │
│      [Morphology+PMI]  [Optical Features]       [Eyelid CV Features]       │
└─────────────┬──────────────────────────────────────────────────────────────┘
              │ Anonymized JSON metrics only (with user consent; no raw video)
              ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                    Supabase (PostgreSQL + Auth + RLS)                      │
│  profiles | measurement_sessions | measurements | model_versions |         │
│  user_consents | paired_research_samples                                   │
└────────────────────────────────────────────────────────────────────────────┘
              ▲
              │ Offline Python Research (ml-research/) — Separate Modalities
┌─────────────┴──────────────────────────────────────────────────────────────┐
│  PhysioNet PTT-PPG (BP)  |  DataverseNO NIR (Glucose)  |  RODBUK (Lipids)  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 6. Technology Stack
- **Frontend:** Next.js `16.5.3`, React `19.3.1`, TypeScript `^5`, Tailwind CSS `4.3.3`, Recharts, Lucide Icons, Framer Motion.
- **Computer Vision & Signal Processing:** `@mediapipe/tasks-vision` (`0.10.34`), HTML5 Canvas `ImageData`, pure TypeScript DSP (`pos.ts`, `chrom.ts`, `ica.ts`, `filtering.ts`, `heartRate.ts`, `signalQuality.ts`).
- **Backend & Auth:** Supabase PostgreSQL, Supabase Auth, Row Level Security (`@supabase/supabase-js`, `@supabase/ssr`).
- **Offline ML Research:** Python 3.12 (`numpy`, `pandas`, `scipy`, `scikit-learn`; optional `lightgbm`, `xgboost`, `torch`, `opencv-python`, `wfdb`).
- **Testing:** Vitest (`frontend/tests/*.test.ts`).

---

## 7. Webcam Acquisition Methodology
- Implemented in `frontend/hooks/useFacialScan.ts` (`useFacialScan`).
- Requests `getUserMedia` with `facingMode: "user"`, ideal `640×480` at `30 fps`, `audio: false`.
- **Performance Optimization:** Lightweight frame acquisition, MediaPipe inference, and tight ROI bounding-box `getImageData` (`computeBoundingBoxForRois`) run at camera frame rate, while heavy DSP (`estimateHeartRateFromRoiSamples`, `extractBpFeaturesFromRoi`, `evaluateGlucoseResearchModule`) is decoupled onto a `2000 ms` cadence to avoid blocking `requestAnimationFrame`.
- Quality checks (`frontend/services/cvQuality.ts`):
  - **Lighting (`assessLightingQuality`):** Computes relative luminance (`0.2126 R + 0.7152 G + 0.0722 B`); flags `< 45` or `> 225` as `poor`, `45–75` / `195–225` as `fair`, `75–195` as `good`.
  - **Motion (`computeLandmarkDisplacement`):** Tracks mean Euclidean displacement across anchor landmarks `[1, 10, 234, 454]`; flags `> 0.012` normalized units as `poor` (`roiStable: false`).

---

## 8. MediaPipe Facial ROI Methodology
- Implemented in `frontend/services/faceLandmarker.ts` (`VIDEO` mode, `numFaces: 1`, GPU delegate with CPU fallback) and `frontend/services/roiExtraction.ts`.
- **rPPG ROIs:** Forehead (`[10, 67, 109, 151, 297, 338]`), Left Cheek (`[50, 116, 117, 118, 123, 147, 187, 205]`), Right Cheek (`[280, 345, 346, 347, 352, 376, 411, 425]`).
- **Extended 6-ROI Grid (Glucose Optical):** Adds Nose Bridge (`[6, 197, 195, 5, 168]`), Chin (`[152, 148, 176, 377, 400]`), and Perioral (`[164, 0, 393, 167]`).
- **Eyelid ROIs (Cholesterol CV):** Left Eyelid (`[33, 133, 159, 145, 246, 161, 160, 144]`) and Right Eyelid (`[362, 263, 386, 374, 466, 388, 387, 373]`) with `25%` padding.

---

## 9. rPPG Signal Processing Methodology
1. **Uniform Resampling:** Linear interpolation onto a `30 Hz` grid (`resampleToUniformGrid`).
2. **Detrending:** Centered moving-average subtraction (`detrendSignal`, `windowSize = 30`).
3. **Bandpass Filtering:** Zero-phase (`filtfiltBiquad`) 2nd-order Butterworth `0.7–3.5 Hz` (`42–210 BPM`).
4. **Pulse Extraction:** POS (`1.6s` window), CHROM (`1.6s` window), and experimental 3-channel FastICA (`extractIcaSignal`, `tanh` contrast).
5. **Frequency & Time-Domain Analysis:** Hann-windowed zero-padded Radix-2 FFT (`nfft >= 2048`) with parabolic peak interpolation; adaptive peak detection (`detectPulsePeaks`) with 1s block RMS motion rejection (`> 3× medianRms`) and MAD outlier filtering (`computeFilteredIbiBpm`).
6. **SQI Gating:** `SQI = round((0.65 * snrRatio + 0.35 * algorithmAgreement) * 100)`. Rejects scans with `duration < 10s`, `SQI < 35%`, `|posBpm - chromBpm| > 12 BPM`, or unreliable IBI discrepancy with `SQI < 50%`.

---

## 10. Individual HR, BP, Glucose, and Cholesterol Algorithms & Dashboard Reporting
- **Heart Rate (`heartRate.ts`):** **Implemented.** Outputs consensus FFT BPM (`(posBpm + chromBpm)/2`), individual `posBpm`, `chromBpm`, experimental `icaBpm` (if `spectralSnr >= 0.12`), and filtered `ibiBpm`, along with per-algorithm consensus deltas (`posDeltaBpm`, `chromDeltaBpm`, `icaDeltaBpm`), `icaDisagreement` (`> 12 BPM`), `ibiAgreementDeltaBpm`, `peakReliability` (`reliable`/`moderate`/`unreliable`), `rollingStabilityStdBpm`, and `sqiLabel` (`Low` `< 35%`, `Moderate` `35–64%`, `Good` `>= 65%`). Rejects scans with `duration < 10s`, `SQI < 35%`, `|posBpm - chromBpm| > 12 BPM`, or unreliable IBI discrepancy when `SQI < 50%`.
- **Blood Pressure (`bloodPressure.ts`):** **Features Implemented; Clinical Prediction Unavailable.** Extracts 18 fields (`meanIbiSec`, `sdnnMs`, `rmssdMs` computed on adjacent MAD-filtered valid cardiac cycles, `validBeatCount`, `rejectedBeatCount`, `isSignalValid`, `meanPulseAmp`, `systolicRiseTimeSec`, `diastolicDecayTimeSec`, `meanHalfWidthSec`, `pulseArea`, `dicroticNotchDetectedRate`, `acDcR/G/B`, `pulseMorphologyIndex` `0–100`). `sbp`/`dbp` remain `null` without a trained facial-video model.
- **Blood Glucose (`glucoseResearch.ts`):** **Optical Features Implemented; Clinical Prediction Unavailable.** Computes 6-ROI `rMean`, `gMean`, `bMean`, `gRRatio`, `bGRatio`, `pulseAmplitude`, `pulseVariabilityMs`, `perfusionIndex`, `activeRoiCount`, 5s `windowCount`, and `temporalStabilityStd`.
- **Cholesterol (`cholesterolResearch.ts`):** **Eyelid CV Implemented; Serum Lipid Prediction Unavailable.** Applies luminance gain normalization (`targetLuma = 130`, clamped `[0.7, 1.4]`), converts RGB to HSV and CIELAB `b*`, segments yellowish candidates (`H ∈ [30,70]`, `S >= 0.20`, `V >= 0.24`, `Lab b* >= 18`), applies 3×3 morphological opening and closing (`morphOpenClose`), counts 4-connected components (`>= 4 px`), computes `textureContrast`, and compares left vs. right eye CIELAB `b*` (`leftEyeLabB`, `rightEyeLabB`, `eyeAsymmetryDelta`).
- **Dashboard Analytics, Validation & Reporting:**
  - `ResearchAnalyticsSection` (`frontend/components/charts/ResearchAnalyticsSection.tsx`): Expandable section displaying the filtered rPPG waveform, POS/CHROM/ICA/IBI comparison bar chart, Heart Rate stability trend, BP PMI trend, Glucose perfusion trend, bilateral Eye ROI CIELAB `b*` comparison, and Signal Quality summary—all driven by live session samples.
  - `ResearchValidationSection` (`frontend/components/dashboard/ResearchValidationSection.tsx`): Displays the 4-module implementation status table and 8 clinical validation milestones without fabricated completion percentages.
  - `buildSessionReport` (`frontend/services/sessionService.ts`): Generates downloadable JSON reports containing `sessionId`, `generatedAt`, `durationSeconds`, `signalQuality`, `heartRateAlgorithms`, `bloodPressureFeatures`, `glucoseOpticalFeatures`, `cholesterolOcularFeatures`, per-parameter validation statuses, technical limitations, and the non-diagnostic research disclaimer.

---

## 11. Dataset Collection and Preprocessing
- **Investigated & Verified Sources:** See `ml-research/dataset_metadata/datasets_manifest.json` and `ml-research/reports/dataset_availability_report.md`.
  - Restricted facial-video + BP: **BP4D+** (`200`, EULA), **VitalVideos** (`200`, approval), **CLBP-400** (`200`, sample public / full restricted), **VIPL-HR** (`200` on ICT CAS, `404` on GitHub mirror; HR-focused).
  - Downloaded open-access offline datasets: **PhysioNet PTT-PPG v1.1.0** (`15` subjects, `93` 10s windows) and **DataverseNO Aqueous Glucose NIR** (`120` samples, `3` cuvettes, `4200` wavelengths).
  - Timed out: RODBUK Raman Lipids (`uj.rodbuk.pl`, `ifj.rodbuk.pl`).
- **Paired Collection (`/collect`):** Captures pseudonymous participant numerical features + optional cuff BP / lab HbA1c / lipid values into `paired_research_samples` without storing raw video.

---

## 12. ML/DL Model Architecture
- **Implemented Offline (`ml-research/training/`):**
  - `train_bp_models.py`: `Pipeline([SimpleImputer("median"), StandardScaler(), Estimator])` for Random Forest, Extra Trees, SVR (RBF), Gradient Boosting, and optional XGBoost, with `feature_importances_` extraction.
  - `train_ptt_ppg_bp.py`: Benchmarked RF, SVR, and GBR on 500 Hz fingertip PPG.
  - `train_aqueous_nir_glucose.py`: SNV + Savitzky-Golay 1st derivative + PLSR (`n_components=8`), PCA+SVR, and PCA+Random Forest (`run_exploratory_pca` in `glucose_features.py`).
- **Proposed / Future:** `train_glucose_research.py` (PyTorch MLP) and 1D-CNN/ResNet architectures for future paired facial-video cohorts.

---

## 13. Training and Validation Methodology
- Strict separation between training and held-out test sets via `GroupShuffleSplit` (by `subject_id` for BP, by `Kuvette` for NIR Glucose) and `GroupKFold` cross-validation inside `train_bp_models.py`.
- Training metrics are never reported as test metrics.

---

## 14. Evaluation Metrics
- **Regression (`ml-research/evaluation/bland_altman.py`):** MAE, RMSE, R², Bias, and Bland–Altman 95% Limits of Agreement (`bias ± 1.96 * SD`).
- **Classification (`ml-research/evaluation/classification_metrics.py`):** Precision, Recall, F1-score, Sensitivity, Specificity, AUC-ROC, and Confusion Matrix.

---

## 15. Security and Privacy
- All facial video and landmark processing runs locally in the browser; no raw video or biometric identity embeddings are uploaded.
- Supabase RLS enforces `auth.uid() = user_id` on `profiles`, `measurement_sessions`, `measurements`, `user_consents`, and `paired_research_samples`.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` only; service-role keys are never exposed in frontend code.

---

## 16. Deployment Architecture
- **Frontend:** Vercel Hobby (Next.js App Router over HTTPS, required for `getUserMedia`).
- **Database & Auth:** Supabase Free Tier (PostgreSQL + RLS + Email Auth).
- **Zero Paid Inference Servers:** All live CV and rPPG DSP execute client-side.

---

## 17. Current Implementation Results (Experimentally Measured)
- **Unit Tests:** 24/24 Vitest unit tests passing across 8 suites (synthetic CV, rPPG, BP morphology, Glucose 6-ROI, Cholesterol HSV/Lab, session reports, and Phase 10 IBI/ICA checks).
- **Offline BP Benchmark (PhysioNet PTT-PPG, 15 subjects, 4 held-out test subjects):**
  - SBP: RF MAE `33.52 mmHg` (R² `-7.559`), SVR MAE `28.73 mmHg` (R² `-5.308`), GBR MAE `35.62 mmHg` (R² `-8.679`).
  - DBP: RF MAE `15.99 mmHg` (R² `-2.986`), SVR MAE `13.97 mmHg` (R² `-2.036`), GBR MAE `16.00 mmHg` (R² `-3.026`).
  - *Finding:* Uncalibrated single-site PPG morphology does not generalize across subjects, validating our decision to keep live `mmHg` predictions disabled.
- **Offline Glucose NIR Benchmark (DataverseNO, 87 train / 33 held-out cuvette test):**
  - PLSR: MAE `110.97 mg/dL`, RMSE `166.93 mg/dL`, R² `0.657`.
  - SVR: MAE `192.45 mg/dL`, R² `0.224`; Random Forest: MAE `223.84 mg/dL`, R² `0.059`.
- **Target vs. Achieved:** The assessment's `85–95%` accuracy is a **future target** contingent on paired clinical cohorts and appropriate optical sensors, **not** an achieved result.

---

## 18. Limitations and Scientific Feasibility
1. Restricted facial-video + cuff-BP datasets require institutional EULA approval.
2. Ordinary RGB webcams cannot physically measure blood glucose (`mg/dL`) or serum lipids (`LDL`/`HDL`/`Total`).
3. Eyelid yellowish candidate detection is a superficial visual research feature and does not measure serum cholesterol.

---

## 19. Future Improvements
1. Acquire institutional access to BP4D+ / VitalVideos / CLBP-400 and train subject-calibrated rPPG BP models.
2. Conduct IRB-approved paired data collection via `/collect` with validated cuff BP and venous lab HbA1c/lipid panels.
3. Integrate external WebUSB/BLE NIR spectroscopy hardware for direct non-invasive optical glucose/lipid research.

---

## 20. References
1. Wang, W., den Brinker, A. C., Stuijk, S., & de Haan, G. (2017). Algorithmic principles of remote PPG. *IEEE Transactions on Biomedical Engineering*, 64(7), 1479–1491.
2. De Haan, G., & Jeanne, V. (2013). Robust pulse rate from chrominance-based rPPG. *IEEE Transactions on Biomedical Engineering*, 60(10), 2878–2886.
3. Poh, M. Z., McDuff, D. J., & Picard, R. W. (2010). Non-contact, automated cardiac pulse measurements using video imaging and blind source separation. *Optics Express*, 18(10), 10762–10774.
4. Mehmood, K., et al. PhysioNet Pulse Transit Time PPG Dataset (v1.1.0).
5. Fuglerud, S. S., et al. (2021). Aqueous glucose measured by NIR spectroscopy. DataverseNO, `doi:10.18710/NSHFAK`.

