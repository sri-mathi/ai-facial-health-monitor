# AI Facial Health Monitor

> **Research Prototype Disclaimer:** AI Facial Health Monitor is an experimental research prototype exploring remote photoplethysmography (rPPG), computer vision, signal processing, and optical biomarker modeling. It is **not** a certified medical device and must not be used for diagnosis, treatment, or clinical decision-making.

## Overview

AI Facial Health Monitor investigates the feasibility of estimating four health-related parameters from facial video:

1. **Heart Rate (Primary Working Feature):** Browser-based rPPG using MediaPipe Face Landmarker, forehead/cheek ROI extraction, POS & CHROM algorithms, bandpass filtering (0.7–3.5 Hz), FFT, and Signal Quality Index (SQI).
2. **Blood Pressure (Experimental rPPG + ML):** Feature-extraction and regression interface for SBP/DBP. Marked unavailable until trained and validated on paired facial video + reference BP datasets.
3. **Blood Glucose (Experimental Research Module):** Explores facial temporal signals, HbA1c, diabetes-risk classification, and optical spectroscopy literature. Ordinary RGB webcam rPPG does not directly measure blood glucose.
4. **Cholesterol (Experimental Optical-Biomarker Module):** Explores NIR/Raman/diffuse reflectance spectroscopy for Total, LDL, and HDL cholesterol. Marked research-only without spectral hardware and paired lipid-profile datasets.

## Project Structure

```
ai-facial-health-monitor/
├── frontend/          # Next.js 16 + React + TypeScript + Tailwind CSS
├── ml-research/       # Offline Python ML research & evaluation pipelines
├── supabase/          # PostgreSQL migrations & Row Level Security policies
└── docs/              # Architecture, methodology, validation, privacy, deployment
```

## Getting Started (Frontend)

```bash
cd frontend
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```

## Privacy & Safety

- Webcam video processing runs **locally in the browser** by default.
- No raw facial video or biometric identity embeddings are uploaded or stored.
- Supabase Row Level Security (RLS) ensures users can only access and delete their own saved session summaries.

