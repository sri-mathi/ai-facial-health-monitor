# Validation & Testing Protocol

## Software Verification (Implemented)
- `frontend/tests/cvPipeline.test.ts`: ROI extraction, failed face detection, lighting, and head motion checks.
- `frontend/tests/rppgPipeline.test.ts`: Synthetic 72/105 BPM accuracy, flat-signal, short-recording, and noise rejection.
- `frontend/tests/bloodPressure.test.ts`: Pulse morphology extraction, PMI computation, and unavailable-model handling.
- `frontend/tests/glucoseResearch.test.ts`: RGB/perfusion feature extraction and target separation.
- `frontend/tests/cholesterolResearch.test.ts`: Eye-region HSV/Lab analysis and lipid target separation.
- `frontend/tests/sessionReport.test.ts`: 4-parameter report generation and disclaimer integrity.

## Clinical & ML Validation Requirements
- **Subject-Independent Splits:** `GroupShuffleSplit` by `subject_id` (training metrics are never reported as test metrics).
- **Regression Metrics:** MAE, RMSE, R², plus Bland–Altman bias and 95% Limits of Agreement for BP.
- **Classification Metrics:** Precision, Recall, F1, and confusion matrix.
- **Synthetic Data Rule:** Synthetic signals are strictly for software unit testing and are never presented as clinical validation.

