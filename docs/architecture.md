# AI Facial Health Monitor — System Architecture

> **Disclaimer:** AI Facial Health Monitor is an experimental research prototype for exploring remote photoplethysmography (rPPG) and optical biomarker modeling. It is **not** a certified medical device and must not be used for clinical diagnosis or medical decision-making.

## 1. High-Level Architecture

The application uses a **browser-first architecture** to minimize deployment cost (compatible with Vercel Hobby + Supabase Free Tier) and maximize user privacy (no raw webcam video leaves the browser by default).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Browser (Next.js App)                         │
│                                                                         │
│  [Webcam MediaDevices] ──► [MediaPipe Face Landmarker]                  │
│                                    │                                    │
│                                    ▼                                    │
│                          [HTML Canvas ROI Extraction]                   │
│                     (Forehead, Left Cheek, Right Cheek)                 │
│                                    │                                    │
│                                    ▼                                    │
│                     [Signal Quality & rPPG Pipeline]                    │
│              (POS, CHROM, Detrend, Bandpass 0.7–3.5 Hz, FFT)            │
│                                    │                                    │
│          ┌─────────────────────────┼─────────────────────────┐          │
│          ▼                         ▼                         ▼          │
│   [Heart Rate (BPM)]     [BP Feature Extractor]    [Research Modules]   │
│   (Measured Estimate)    (Experimental Interface)  (Glucose/Cholesterol)│
└──────────┬──────────────────────────────────────────────────────────────┘
           │ JSON session summary + anonymized metrics (with user consent)
           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      Supabase (Free Tier / PostgreSQL)                  │
│   - Auth (Email / OAuth)                                                │
│   - Row Level Security (RLS) on all user tables                         │
│   - Tables: profiles, measurement_sessions, measurements,               │
│             model_versions, user_consents                               │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Module Responsibilities

### Frontend (`frontend/`)
- **`app/`**: Next.js App Router pages (Landing, Dashboard, Login/Signup, Scan, Results, History, Profile/Settings, Methodology, Privacy).
- **`components/camera/`**: Webcam preview, face-positioning guide, lighting/movement indicators.
- **`components/face-detection/`**: MediaPipe Face Landmarker overlay and ROI bounding boxes.
- **`components/health-cards/`**: Four simultaneous parameter cards (Heart Rate, Blood Pressure, Blood Glucose, Cholesterol) with explicit validation/model status badges.
- **`components/charts/`**: Recharts-based rPPG waveform and Signal Quality Index (SQI) visualizations.
- **`services/`**: Pure TypeScript signal-processing and experimental model inference interfaces.

### ML Research (`ml-research/`)
- Offline Python environment for dataset inspection, feature engineering, subject-independent cross-validation, and model export.
- Models are only surfaced in the frontend when genuinely trained, evaluated, and versioned in `model_versions`.

### Database (`supabase/migrations/`)
- PostgreSQL schema with strict Row Level Security (`auth.uid() = user_id`).
- No raw webcam frames or biometric identity embeddings are stored.

## 3. Parameter Scientific Status

| Parameter | Method | Status in Phase 1 |
|---|---|---|
| **Heart Rate** | rPPG (POS / CHROM + FFT + SQI) | Primary working feature (implemented in Phases 2–3) |
| **Blood Pressure** | Experimental rPPG morphology + ML regression | Interface only; unavailable until trained on paired reference data |
| **Blood Glucose** | Experimental facial temporal / HbA1c / NIR research | Research-only status; ordinary RGB rPPG cannot measure glucose |
| **Cholesterol** | Experimental optical spectroscopy (NIR/Raman) | Research-only status; requires spectral hardware & paired lipid labels |

