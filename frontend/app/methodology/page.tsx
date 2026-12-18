import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import validationSummary from "@/data/validation_summary.json";

const datasetRows = [
  {
    name: "BP4D+",
    param: "Blood Pressure",
    size: "140 subjects",
    access: "Restricted (EULA)",
    url: "https://cove.thecvf.com/datasets/523",
    notes: "Multimodal facial video + continuous BP/HR/EDA.",
  },
  {
    name: "VitalVideos (Europe-1)",
    param: "Blood Pressure",
    size: "850 participants",
    access: "Restricted (Approval)",
    url: "https://vitalvideos.org/",
    notes: "Facial videos + synchronized PPG, HR, SpO2, BP.",
  },
  {
    name: "CLBP-400",
    param: "Blood Pressure",
    size: "400 adults",
    access: "Sample public / Full restricted",
    url: "https://www.clbp300.org/",
    notes: "Facial videos + clinical SBP, DBP, HR, lighting info.",
  },
  {
    name: "VIPL-HR",
    param: "Heart Rate (not BP)",
    size: "107–500 subjects",
    access: "Restricted (Faculty EULA)",
    url: "https://vipl.ict.ac.cn/en/resources/databases/202007/t20200714_32718.html",
    notes: "Primarily HR/SpO2; do not assume BP labels.",
  },
  {
    name: "Glucose Screening",
    param: "Glucose (NIR + Wearable)",
    size: "15,720 sessions",
    access: "Public (Mendeley)",
    url: "https://data.mendeley.com/datasets/w24ycgvcby/4",
    notes: "660nm/940nm NIR + wearable; separates measured vs synthetic records.",
  },
  {
    name: "Aqueous Glucose NIR",
    param: "Glucose Spectroscopy",
    size: "Experimental spectra",
    access: "Public (DataverseNO)",
    url: "https://dataverse.no/dataset.xhtml?persistentId=doi:10.18710/NSHFAK",
    notes: "NIR spectra + interferents; not facial RGB.",
  },
  {
    name: "Raman Glucose",
    param: "Glucose Spectroscopy",
    size: "Spectral CSV",
    access: "Public (Mendeley)",
    url: "https://data.mendeley.com/datasets/yk75sxk6p5/1",
    notes: "Raman scattering spectra; not facial RGB.",
  },
  {
    name: "Raman Spectroscopy of Lipids",
    param: "Cholesterol / Lipids",
    size: "Public spectra",
    access: "Public (RODBUK)",
    url: "https://uj.rodbuk.pl/dataset.xhtml?persistentId=doi:10.57903/UJ/VQDUMD",
    notes: "Raman lipid spectra; not human serum LDL/HDL.",
  },
  {
    name: "Raman & IR Lipids",
    param: "Cholesterol / Lipids",
    size: "Public spectra",
    access: "Public (RODBUK)",
    url: "https://ifj.rodbuk.pl/dataset.xhtml?persistentId=doi:10.48733/IFJPAN/5TCWBK",
    notes: "Lipid spectral measurements; not facial-video-to-cholesterol.",
  },
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="research">Future Research Target: 85–95%</Badge>
          <Badge variant="unavailable">Target Only — Not Achieved</Badge>
          <Badge variant="experimental">
            Last Evaluation: {validationSummary.generated_at.slice(0, 10)}
          </Badge>
        </div>
        <h1 className="text-3xl font-bold text-white">
          Research Methodology, Datasets & Validation
        </h1>
        <p className="text-sm text-slate-400">
          Current Status: <strong>Pending Independent Clinical Validation</strong>.
          Transparent documentation of signal processing, computer vision,
          dataset provenance, and measured offline evaluation metrics.
        </p>
      </div>

      {/* Dataset Provenance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Investigated Dataset Sources & Access Status</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300 border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-4">Dataset</th>
                <th className="py-2 pr-4">Target / Modality</th>
                <th className="py-2 pr-4">Size</th>
                <th className="py-2 pr-4">Access</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {datasetRows.map((d) => (
                <tr key={d.name}>
                  <td className="py-2.5 pr-4 font-medium text-cyan-300">
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:underline"
                    >
                      {d.name}
                    </a>
                  </td>
                  <td className="py-2.5 pr-4">{d.param}</td>
                  <td className="py-2.5 pr-4 font-mono">{d.size}</td>
                  <td className="py-2.5 pr-4">{d.access}</td>
                  <td className="py-2.5 text-slate-400">{d.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>1. Heart Rate — rPPG Pipeline</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-300 space-y-2 leading-relaxed">
            <p>
              <strong>Features & Preprocessing:</strong> MediaPipe Face Landmarker
              forehead, left cheek, and right cheek ROIs; uniform 30 Hz
              resampling; POS & CHROM projections; moving-average detrending;
              zero-phase 0.7–3.5 Hz Butterworth bandpass filter; Hann windowing.
            </p>
            <p>
              <strong>Estimation & Gating:</strong> Zero-padded Radix-2 FFT with
              parabolic peak interpolation, systolic peak IBI cross-check, and
              Signal Quality Index (SQI) gating (rejects SQI &lt; 35%).
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Blood Pressure — Morphology & ML</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-300 space-y-2 leading-relaxed">
            <p>
              <strong>Features:</strong> Pulse amplitude, half-width, systolic
              rise time, diastolic decay time, pulse area, IBI, SDNN/RMSSD,
              dicrotic notch detection rate, AC/DC RGB ratios, and dimensionless
              Pulse Morphology Index (PMI).
            </p>
            <p>
              <strong>Evaluation Protocol:</strong> Separate SBP/DBP Random
              Forest, XGBoost, and SVR models using subject-independent{" "}
              <code>GroupShuffleSplit</code>, evaluated via MAE, RMSE, R², and
              Bland–Altman 95% Limits of Agreement. Untrained predictions are
              never displayed as mmHg.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3. Blood Glucose — Optical & Spectroscopy</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-300 space-y-2 leading-relaxed">
            <p>
              <strong>Webcam Features:</strong> Mean R/G/B, G/R & B/G ratios,
              pulse amplitude, RMSSD variability, SQI, and green perfusion index.
            </p>
            <p>
              <strong>Distinction:</strong> Ordinary RGB webcam rPPG does not
              measure blood glucose (mg/dL). NIR/Raman spectroscopy pipelines are
              kept strictly separate and evaluated with regression (MAE, RMSE, R²)
              or classification (Precision, Recall, F1, confusion matrix) only on
              valid spectral datasets.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>4. Cholesterol — Eyelid CV & Lipid Spectra</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-300 space-y-2 leading-relaxed">
            <p>
              <strong>Computer Vision:</strong> MediaPipe eyelid/periocular ROI
              extraction with HSV & CIE Lab color-space analysis to quantify
              yellowish candidate-region pixel ratios.
            </p>
            <p>
              <strong>Distinction:</strong> Eyelid visual analysis does not
              determine serum Total, LDL, or HDL cholesterol. Raman/IR lipid
              spectroscopy (SNV + Savitzky-Golay + PLSR/SVR/RF/XGBoost) is kept
              strictly separate.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Clinical Validation & Reporting Integrity</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-slate-300 space-y-2 leading-relaxed">
          <p>
            Training performance is never reported as test performance. Any
            future clinical claim requires IRB-approved prospective trials
            against medical-grade ECG/pulse oximetry, auscultatory/oscillometric
            cuff BP, and venous laboratory blood panels across diverse skin tones
            and lighting environments.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
