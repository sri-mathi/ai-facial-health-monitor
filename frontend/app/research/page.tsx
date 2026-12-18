"use client";

import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import bpReport from "@/data/bp_ptt_ppg_evaluation.json";
import glucoseReport from "@/data/glucose_nir_evaluation.json";

export default function ResearchComparisonPage() {
  const sbpModels = bpReport.targets.sbp;
  const dbpModels = bpReport.targets.dbp;
  const glucoseModels = glucoseReport.models;

  const rfBaPoints = sbpModels.random_forest.bland_altman_points;
  const plsrGlucosePoints = glucoseModels.plsr.pred_vs_actual;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-2">
        <Badge variant="experimental">Phase 8B — Offline Model Benchmarks</Badge>
        <h1 className="text-3xl font-bold text-white">
          Research Comparison & Offline Evaluation
        </h1>
        <p className="text-sm text-slate-400 max-w-3xl">
          Genuine offline training and subject/cuvette-independent evaluation
          results on open-access datasets. These benchmarks use{" "}
          <strong>fingertip PPG</strong> and <strong>NIR spectroscopy</strong>{" "}
          and are kept strictly separate from live RGB webcam inference.
        </p>
      </div>

      {/* Modality Separation Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Modality Separation Matrix</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
            <Badge variant="measured">Live Webcam (rPPG)</Badge>
            <p className="font-medium text-white pt-1">Heart Rate + Optical Features</p>
            <p className="text-slate-400">
              Runs in-browser via MediaPipe + POS/CHROM + FFT. Extracts BP
              morphology index, RGB perfusion, and eyelid Lab color.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
            <Badge variant="experimental">Offline Contact PPG</Badge>
            <p className="font-medium text-white pt-1">PhysioNet PTT-PPG (BP)</p>
            <p className="text-slate-400">
              500 Hz fingertip PPG across {bpReport.unique_subjects} subjects (
              {bpReport.total_windows} windows). Not transferable to webcam rPPG.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
            <Badge variant="research">Offline NIR Spectroscopy</Badge>
            <p className="font-medium text-white pt-1">DataverseNO Glucose NIR</p>
            <p className="text-slate-400">
              4200-channel NIR absorption ({glucoseReport.total_samples}{" "}
              aqueous samples). Not transferable to RGB webcams.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Blood Pressure Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-white">
              Blood Pressure — {bpReport.dataset}
            </h2>
            <p className="text-xs text-slate-400">
              {bpReport.modality} • Train subjects:{" "}
              {bpReport.train_subjects.length} | Held-out test subjects:{" "}
              {bpReport.test_subjects.join(", ")}
            </p>
          </div>
          <Badge variant="unavailable">Offline PPG Benchmark Only</Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                SBP & DBP Subject-Independent Metrics
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Target / Model</th>
                    <th className="py-2 pr-3">MAE</th>
                    <th className="py-2 pr-3">RMSE</th>
                    <th className="py-2 pr-3">R²</th>
                    <th className="py-2">Bias (95% LoA)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono">
                  {(["random_forest", "svr_rbf", "gradient_boosting"] as const).map((m) => (
                    <tr key={`sbp-${m}`}>
                      <td className="py-2 pr-3 font-sans text-cyan-300">
                        SBP • {m}
                      </td>
                      <td className="py-2 pr-3">{sbpModels[m].metrics.mae}</td>
                      <td className="py-2 pr-3">{sbpModels[m].metrics.rmse}</td>
                      <td className="py-2 pr-3">{sbpModels[m].metrics.r2}</td>
                      <td className="py-2">
                        {sbpModels[m].metrics.bias} ({sbpModels[m].metrics.bland_altman_loa_lower} to{" "}
                        {sbpModels[m].metrics.bland_altman_loa_upper})
                      </td>
                    </tr>
                  ))}
                  {(["random_forest", "svr_rbf", "gradient_boosting"] as const).map((m) => (
                    <tr key={`dbp-${m}`}>
                      <td className="py-2 pr-3 font-sans text-blue-300">
                        DBP • {m}
                      </td>
                      <td className="py-2 pr-3">{dbpModels[m].metrics.mae}</td>
                      <td className="py-2 pr-3">{dbpModels[m].metrics.rmse}</td>
                      <td className="py-2 pr-3">{dbpModels[m].metrics.r2}</td>
                      <td className="py-2">
                        {dbpModels[m].metrics.bias} ({dbpModels[m].metrics.bland_altman_loa_lower} to{" "}
                        {dbpModels[m].metrics.bland_altman_loa_upper})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-[11px] text-amber-300/90">
                Note: Negative R² on held-out subjects demonstrates that
                uncalibrated single-site PPG morphology alone does not generalize
                across subjects without calibration or PTT—confirming why webcam
                SBP/DBP remains disabled.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Bland–Altman Plot (SBP • Random Forest)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis
                      type="number"
                      dataKey="mean"
                      name="Mean (mmHg)"
                      stroke="#64748b"
                      fontSize={10}
                    />
                    <YAxis
                      type="number"
                      dataKey="diff"
                      name="Error (mmHg)"
                      stroke="#64748b"
                      fontSize={10}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0a1226",
                        borderColor: "rgba(34,211,238,0.3)",
                        borderRadius: "10px",
                        fontSize: "11px",
                      }}
                    />
                    <ReferenceLine y={0} stroke="#64748b" strokeDasharray="3 3" />
                    <Scatter
                      name="Test Windows"
                      data={rfBaPoints}
                      fill="#22d3ee"
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Blood Glucose NIR Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-white">
              Blood Glucose — {glucoseReport.dataset}
            </h2>
            <p className="text-xs text-slate-400">
              {glucoseReport.modality} • Train: {glucoseReport.train_samples} |
              Held-out Cuvette Test: {glucoseReport.test_samples}
            </p>
          </div>
          <Badge variant="research">NIR Spectroscopy Only</Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                NIR Spectroscopy Regression Metrics ({glucoseReport.unit})
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Model</th>
                    <th className="py-2 pr-3">MAE (mg/dL)</th>
                    <th className="py-2 pr-3">RMSE (mg/dL)</th>
                    <th className="py-2">R²</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono">
                  {(["plsr", "svr_rbf", "random_forest"] as const).map((m) => (
                    <tr key={m}>
                      <td className="py-2.5 pr-3 font-sans text-amber-300">
                        {m}
                      </td>
                      <td className="py-2.5 pr-3">{glucoseModels[m].mae_mg_dl}</td>
                      <td className="py-2.5 pr-3">{glucoseModels[m].rmse_mg_dl}</td>
                      <td className="py-2.5">{glucoseModels[m].r2}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Predicted vs. Actual Glucose (PLSR • NIR Spectra)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis
                      type="number"
                      dataKey="actual"
                      name="Actual (mg/dL)"
                      stroke="#64748b"
                      fontSize={10}
                    />
                    <YAxis
                      type="number"
                      dataKey="predicted"
                      name="Predicted (mg/dL)"
                      stroke="#64748b"
                      fontSize={10}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0a1226",
                        borderColor: "rgba(251,191,36,0.3)",
                        borderRadius: "10px",
                        fontSize: "11px",
                      }}
                    />
                    <Scatter
                      name="NIR Test Samples"
                      data={plsrGlucosePoints}
                      fill="#fbbf24"
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Cholesterol Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">
            Cholesterol — Raman Lipid Spectroscopy & Eyelid CV Status
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-slate-300 space-y-2">
          <p>
            <strong>Pipeline A (Facial CV):</strong> Live eyelid/periocular ROI
            HSV & CIE Lab yellowish candidate analysis runs in-browser on the
            Dashboard. Does not infer serum LDL, HDL, or Total Cholesterol.
          </p>
          <p className="text-slate-400">
            <strong>Pipeline B (Raman Lipids):</strong> Both RODBUK Raman lipid
            repositories (<code>uj.rodbuk.pl</code> and{" "}
            <code>ifj.rodbuk.pl</code>) timed out during automated download;
            preprocessing and regression scripts remain ready in{" "}
            <code>ml-research/training/train_cholesterol_models.py</code>.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

