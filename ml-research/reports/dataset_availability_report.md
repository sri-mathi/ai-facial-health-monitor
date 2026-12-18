# Dataset Availability & Provenance Report

**Checked:** 2026-12-17  
**Policy:** Never fabricate clinical labels, never silently substitute datasets when access is restricted, and never apply spectroscopy weights to ordinary RGB webcam inputs.

## 1. Blood Pressure Datasets
| Dataset | URL | HTTP Check | Access | Modality & Notes |
|---|---|---|---|---|
| **BP4D+** | https://cove.thecvf.com/datasets/523 | `200` | Restricted (EULA) | Multimodal facial video + physiological BP/HR/EDA. Requires institutional approval. |
| **VitalVideos** | https://vitalvideos.org/ | `200` | Restricted (Approval) | Facial videos + PPG, HR, SpO2, BP (Europe-1: 850 participants). |
| **CLBP-400** | https://www.clbp300.org/ | `200` | Sample public / Full restricted | Facial videos + clinical SBP, DBP, HR, lighting info (400 adults). |
| **VIPL-HR** | https://vipl.ict.ac.cn/en/resources/databases/202007/t20200714_32718.html | `200` | Restricted (Faculty EULA) | Primarily an HR/rPPG dataset; do **not** assume BP labels. |

## 2. Blood Glucose & Spectroscopy Datasets
| Dataset | URL | HTTP Check | Access | Modality & Notes |
|---|---|---|---|---|
| **Glucose Screening** | https://data.mendeley.com/datasets/w24ycgvcby/4 | `500` (transient/server) | Public | 15,720 sessions; 660nm/940nm NIR + wearable + diabetes labels. Contains both measured & synthetic records—must separate before evaluation. |
| **Aqueous Glucose NIR** | https://dataverse.no/dataset.xhtml?persistentId=doi:10.18710/NSHFAK | `200` | Public | NIR spectroscopy + interferents. Suitable for spectroscopy experimentation only, not facial RGB. |
| **Raman Glucose** | https://data.mendeley.com/datasets/yk75sxk6p5/1 | `200` | Public | Raman scattering spectra + glucose levels. Not facial RGB. |

## 3. Cholesterol & Lipid Spectroscopy Datasets
| Dataset | URL | HTTP Check | Access | Modality & Notes |
|---|---|---|---|---|
| **Raman Spectroscopy of Lipids** | https://uj.rodbuk.pl/dataset.xhtml?persistentId=doi:10.57903/UJ/VQDUMD | `200` | Public | Public Raman lipid spectra; not human serum LDL/HDL or facial video. |
| **Raman & IR Spectra of Lipids** | https://ifj.rodbuk.pl/dataset.xhtml?persistentId=doi:10.48733/IFJPAN/5TCWBK | `000ERR` (timeout) | Public | Lipid spectral measurements; does not map facial video to cholesterol. |

## 4. Conclusion
- **Heart Rate (rPPG):** Fully operational in-browser via MediaPipe + POS/CHROM + FFT + SQI.
- **Blood Pressure:** Browser extracts full pulse morphology features + dimensionless **Pulse Morphology Index (PMI)**; SBP/DBP (mmHg) remains disabled until a restricted paired dataset (BP4D+ / VitalVideos / CLBP-400) is approved and placed in `ml-research/datasets/bp/`.
- **Blood Glucose & Cholesterol:** Ordinary RGB webcams cannot measure glucose or lipid concentrations. Browser computes actual RGB/perfusion features (Glucose module) and eyelid/periocular HSV/Lab yellowish candidate-region analysis (Cholesterol CV module), while keeping spectroscopy pipelines strictly separate.

