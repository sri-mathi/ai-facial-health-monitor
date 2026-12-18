# Consolidated Pre-Deployment Research Validation Report

**Generated:** 2026-12-18T07:45:41.955613+00:00
**Future Research Target:** 85–95% *(Target Only — Not Achieved)*

## Module Validation Summary
| Module | Dataset | Participants | Recordings/Samples | MAE | RMSE | Status |
|---|---|---|---|---|---|---|
| Heart Rate | UBFC-rPPG / PURE (manual placement) | 0 | 0 | N/A | N/A | Manual dataset download required for UBFC-rPPG / PURE offline benchmark |
| Blood Pressure | None (paired facial-BP EULA required) | 0 | 0 | N/A | N/A | Pending independent BP reference validation. |
| Blood Glucose (Aqueous NIR) | DataverseNO Aqueous Glucose NIR Spectroscopy (doi:10.18710/NSHFAK) | 0 | 114 | 49.024 | 112.141 | Experimental – Clinical blood glucose validation pending. |
| Cholesterol | None (lab lipid dataset unavailable) | 0 | 0 | N/A | N/A | Pending suitable reference dataset and independent laboratory validation. |

## Scientific Limitations
- **Heart Rate:** Live browser rPPG (POS/CHROM/ICA + SQI) is implemented and active in frontend/services/heartRate.ts; UBFC-rPPG (Google Drive) and PURE (TU Ilmenau request) require manual placement into research/datasets/hr/.
- **Blood Pressure:** No paired facial-video + cuff-BP dataset is publicly downloadable without institutional EULA (BP4D+, VitalVideos, CLBP-400). Live webcam extracts Pulse Morphology Index (PMI) and MAD-filtered HRV only.
- **Blood Glucose:** Measured on aqueous PBS laboratory mixtures using an XDS NIR spectrometer. Must NOT be reported as human clinical blood glucose accuracy or used on RGB webcam inputs.
- **Cholesterol:** No public dataset pairs ordinary RGB facial images with laboratory serum Total/LDL/HDL cholesterol measurements. Live webcam runs ocular colorimetric analysis (HSV/CIELAB b* xanthelasma candidate detection) only.