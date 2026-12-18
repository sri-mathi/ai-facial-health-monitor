"use client";

import { useState } from "react";
import { Download, Save } from "lucide-react";
import { CameraPanel } from "@/components/camera/CameraPanel";
import { HealthCardsGrid } from "@/components/health-cards/HealthCardsGrid";
import { ResearchAnalyticsSection } from "@/components/charts/ResearchAnalyticsSection";
import { ResearchValidationSection } from "@/components/dashboard/ResearchValidationSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useFacialScan } from "@/hooks/useFacialScan";
import {
  buildSessionReport,
  saveMeasurementSessionToSupabase,
} from "@/services/sessionService";
import type { ParameterCardData } from "@/types/health";

export function DashboardWorkspace() {
  const {
    videoRef,
    overlayCanvasRef,
    telemetry,
    rppgResult,
    bpResult,
    glucoseResult,
    cholesterolResult,
    bpSeries,
    hrSeries,
    glucoseSeries,
    cholesterolSeries,
    showLandmarks,
    setShowLandmarks,
    startScan,
    stopScan,
  } = useFacialScan(45);

  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const hrAccepted = Boolean(rppgResult?.accepted && rppgResult.bpm !== null);
  const scanFinished =
    telemetry.status === "completed" || telemetry.status === "failed_quality";

  const cards: ParameterCardData[] = [
    {
      parameter: "heart_rate",
      title: "Heart Rate",
      subtitle: "rPPG Pulse Estimation (POS / CHROM / ICA)",
      primaryValue: hrAccepted ? rppgResult!.bpm : null,
      unit: "BPM",
      predictionTarget: "Resting Heart Rate (0.7–3.5 Hz band)",
      modelStatus: "measured_estimate",
      validationStatus: "validated_prototype",
      modelVersion: "0.4.0-rppg-ica",
      signalQuality: rppgResult ? rppgResult.sqi : telemetry.signalQualityIndex,
      sparkline:
        hrSeries.length >= 2
          ? { data: hrSeries, dataLabel: "BPM", color: "#34d399" }
          : undefined,
      computedMetrics: rppgResult
        ? [
            { label: "POS / CHROM", value: `${rppgResult.posBpm ?? "--"} / ${rppgResult.chromBpm ?? "--"}` },
            {
              label: "ICA (Exp.)",
              value: rppgResult.icaBpm
                ? rppgResult.icaDisagreement
                  ? `${rppgResult.icaBpm} (Disagree Δ${rppgResult.icaDeltaBpm})`
                  : `${rppgResult.icaBpm} (SNR ${rppgResult.icaSpectralSnr})`
                : "Low SNR",
            },
            { label: "IBI (Δ FFT)", value: rppgResult.ibiBpm ? `${rppgResult.ibiBpm} (Δ${rppgResult.ibiAgreementDeltaBpm})` : "--" },
            { label: "Stability / Peak", value: `${rppgResult.rollingStabilityStdBpm !== null ? `±${rppgResult.rollingStabilityStdBpm}` : "--"} / ${rppgResult.peakReliability}` },
          ]
        : undefined,
      confidenceNote: rppgResult
        ? `SQI-derived reliability ${(rppgResult.confidence * 100).toFixed(0)}% (POS ${rppgResult.posBpm} / CHROM ${rppgResult.chromBpm} BPM).`
        : "Calculated via spectral SNR & POS/CHROM agreement.",
      limitationNote:
        telemetry.status === "failed_quality" && rppgResult?.rejectionReason
          ? rppgResult.rejectionReason
          : "Requires 30–60s stable lighting and minimal head motion. Poor-quality scans are rejected.",
      statusMessage:
        telemetry.status === "failed_quality"
          ? rppgResult && rppgResult.posChromDiffBpm !== null && rppgResult.posChromDiffBpm > 12
            ? `Rejected: POS/CHROM diverged (${rppgResult.posChromDiffBpm} BPM)`
            : `Rejected: Low SQI (${rppgResult?.sqi ?? 0}%)`
          : telemetry.status === "scanning"
          ? `Analyzing rPPG (${telemetry.sampleCount} samples)...`
          : "Awaiting webcam scan",
    },
    {
      parameter: "blood_pressure",
      title: "Blood Pressure",
      subtitle: "Pulse Morphology Index (PMI) • Experimental",
      primaryValue: bpResult?.sbp ?? null,
      secondaryValue: bpResult?.dbp ?? null,
      unit: "mmHg",
      predictionTarget: "Clinical Validation Required (SBP/DBP Unavailable)",
      modelStatus: bpResult?.modelStatus ?? "unavailable",
      validationStatus: bpResult?.validationStatus ?? "unavailable",
      modelVersion: bpResult?.modelVersion ?? "0.2.0-morphology",
      signalQuality: bpResult?.features ? rppgResult?.sqi ?? null : null,
      experimentalHeadline: bpResult?.features
        ? {
            value: `${bpResult.features.pulseMorphologyIndex}`,
            unit: "/ 100 PMI",
            caption: "Pulse Morphology Index (NOT systolic/diastolic mmHg)",
          }
        : undefined,
      sparkline:
        bpSeries.length >= 2
          ? { data: bpSeries, dataLabel: "PMI", color: "#22d3ee" }
          : undefined,
      computedMetrics: bpResult?.features
        ? [
            { label: "Rise / Decay", value: `${bpResult.features.systolicRiseTimeSec.toFixed(2)}s / ${bpResult.features.diastolicDecayTimeSec.toFixed(2)}s` },
            { label: "RMSSD / SDNN", value: `${bpResult.features.rmssdMs.toFixed(1)} / ${bpResult.features.sdnnMs.toFixed(1)}ms` },
            { label: "Valid / Rej. Beats", value: `${bpResult.features.validBeatCount} / ${bpResult.features.rejectedBeatCount}` },
            { label: "Pulse Amp / Area", value: `${bpResult.features.meanPulseAmp.toFixed(3)} / ${bpResult.features.pulseArea.toFixed(2)}` },
          ]
        : undefined,
      confidenceNote: "Model weights unavailable until trained on paired BP data.",
      limitationNote:
        bpResult?.reason ??
        "No paired facial video + reference BP dataset loaded yet. Numerical inference disabled.",
      statusMessage: bpResult?.features
        ? bpResult.features.isSignalValid
          ? `Morphology (${bpResult.features.validBeatCount} valid beats); model untrained`
          : `Low-SQI morphology (${bpResult.features.validBeatCount} valid); model untrained`
        : "Model unavailable (Phase 4)",
    },
    {
      parameter: "blood_glucose",
      title: "Blood Glucose",
      subtitle: "Optical Perfusion Index • Research Only",
      primaryValue: glucoseResult?.estimatedValue ?? null,
      unit: glucoseResult?.unit ?? "Risk / HbA1c",
      predictionTarget:
        glucoseResult?.targetLabel ?? "Clinical Validation Required (mg/dL Unavailable)",
      modelStatus: glucoseResult?.modelStatus ?? "research_simulation",
      validationStatus: glucoseResult?.validationStatus ?? "research_only",
      modelVersion: glucoseResult?.modelVersion ?? "0.2.0-optical",
      signalQuality: glucoseResult?.features?.signalQuality ?? null,
      experimentalHeadline: glucoseResult?.features
        ? {
            value: `${glucoseResult.features.perfusionIndex}%`,
            unit: "Perfusion",
            caption: "Optical Perfusion Index (does NOT measure blood glucose or HbA1c)",
          }
        : undefined,
      sparkline:
        glucoseSeries.length >= 2
          ? { data: glucoseSeries, dataLabel: "Perfusion %", color: "#fbbf24" }
          : undefined,
      computedMetrics: glucoseResult?.features
        ? [
            { label: "Mean RGB (6-ROI)", value: `${glucoseResult.features.rMean}/${glucoseResult.features.gMean}/${glucoseResult.features.bMean}` },
            { label: "G/R & B/G", value: `${glucoseResult.features.gRRatio} / ${glucoseResult.features.bGRatio}` },
            { label: "5s Stability", value: `${glucoseResult.features.windowCount}w (σ ${glucoseResult.features.temporalStabilityStd})` },
            { label: "Active ROIs", value: `${glucoseResult.features.activeRoiCount} regions` },
          ]
        : undefined,
      confidenceNote: "Research-only module; not a personal glucose measurement.",
      limitationNote:
        glucoseResult?.scientificNote ??
        "Ordinary RGB webcam rPPG cannot directly measure blood glucose. Direct sensing requires NIR/Raman hardware.",
      statusMessage: glucoseResult?.features
        ? `Optical features extracted (${glucoseResult.features.sampleCount} samples)`
        : "Research-only module (Phase 5)",
    },
    {
      parameter: "cholesterol",
      title: "Cholesterol",
      subtitle: "Experimental Ocular Colorimetric Analysis",
      primaryValue: cholesterolResult?.estimatedValue ?? null,
      unit: cholesterolResult?.unit ?? "Lipid Panel",
      predictionTarget:
        cholesterolResult?.targetLabel ??
        "Total / LDL / HDL Cholesterol (Clinical Validation Required)",
      modelStatus: cholesterolResult?.modelStatus ?? "research_simulation",
      validationStatus: cholesterolResult?.validationStatus ?? "research_only",
      modelVersion: cholesterolResult?.modelVersion ?? "0.2.0-cv-lipid",
      signalQuality: null,
      experimentalHeadline: cholesterolResult?.cvAnalysis?.eyeRoiDetected
        ? {
            value: `${cholesterolResult.cvAnalysis.meanLabB}`,
            unit: "Lab b*",
            caption: "Experimental ocular colorimetric analysis (cannot determine serum LDL/HDL)",
          }
        : undefined,
      sparkline:
        cholesterolSeries.length >= 2
          ? { data: cholesterolSeries, dataLabel: "Lab b*", color: "#60a5fa" }
          : undefined,
      computedMetrics: cholesterolResult?.cvAnalysis
        ? [
            { label: "Eye ROI / Morph", value: cholesterolResult.cvAnalysis.eyeRoiDetected ? `Detected (${cholesterolResult.cvAnalysis.morphCleaned ? "Open/Close" : "Raw"})` : "Not detected" },
            { label: "Candidates", value: `${cholesterolResult.cvAnalysis.candidateRegionCount} (${cholesterolResult.cvAnalysis.yellowishCandidatePercent}%)` },
            { label: "L/R b* (Δ)", value: `${cholesterolResult.cvAnalysis.leftEyeLabB} / ${cholesterolResult.cvAnalysis.rightEyeLabB} (Δ${cholesterolResult.cvAnalysis.eyeAsymmetryDelta})` },
            { label: "Texture / Norm", value: `${cholesterolResult.cvAnalysis.textureContrast} / ${cholesterolResult.cvAnalysis.lightingNormalized ? "Applied" : "No"}` },
          ]
        : undefined,
      confidenceNote: "Research-only module; spectral input required.",
      limitationNote:
        cholesterolResult?.scientificNote ??
        "Ordinary RGB facial video does not directly measure cholesterol. Requires NIR/Raman/diffuse reflectance spectra.",
      statusMessage: cholesterolResult?.cvAnalysis?.eyeRoiDetected
        ? `Eye ROI analyzed (${cholesterolResult.cvAnalysis.yellowishCandidatePercent}% candidate)`
        : "Research-only module (Phase 6)",
    },
  ];

  const handleSaveSession = async () => {
    setSaving(true);
    setSaveFeedback(null);
    const res = await saveMeasurementSessionToSupabase({
      durationSeconds: telemetry.elapsedSeconds || 45,
      signalQuality: rppgResult?.sqi ?? null,
      sessionStatus:
        telemetry.status === "completed" ? "completed" : "failed_quality",
      cards,
    });
    setSaving(false);
    setSaveFeedback(
      res.ok
        ? "Session saved to your Supabase history."
        : res.error ?? "Unable to save session."
    );
  };

  const handleDownloadReport = () => {
    const report = buildSessionReport({
      sessionId: telemetry.sessionId ?? null,
      durationSeconds: telemetry.elapsedSeconds || 45,
      signalQuality: rppgResult?.sqi ?? null,
      cards,
      rppgResult,
      bpFeatures: bpResult?.features ?? null,
      glucoseFeatures: glucoseResult?.features ?? null,
      cholesterolCv: cholesterolResult?.cvAnalysis ?? null,
    });
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `facial-health-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Biometric Research Dashboard
            </h1>
            <Badge variant="measured">Live rPPG + Research</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Live MediaPipe ROI extraction, POS/CHROM rPPG heart-rate estimation
            with SQI gating, and simultaneous research modules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={!scanFinished || saving}
            onClick={handleSaveSession}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Session"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!scanFinished}
            onClick={handleDownloadReport}
          >
            <Download className="h-3.5 w-3.5" />
            Download Report
          </Button>
        </div>
      </div>

      {saveFeedback && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/30 px-4 py-2.5 text-xs text-cyan-200">
          {saveFeedback}
        </div>
      )}

      {/* Two-Column Main Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Camera & Signal Telemetry */}
        <div className="lg:col-span-5">
          <CameraPanel
            videoRef={videoRef}
            overlayCanvasRef={overlayCanvasRef}
            telemetry={telemetry}
            showLandmarks={showLandmarks}
            onToggleLandmarks={() => setShowLandmarks((v) => !v)}
            onStartScan={startScan}
            onStopScan={stopScan}
          />
        </div>

        {/* Right Column: 2x2 Health Parameter Cards */}
        <div className="lg:col-span-7">
          <HealthCardsGrid cards={cards} />
        </div>
      </div>

      {/* Detailed Research Analytics Section */}
      <ResearchAnalyticsSection
        telemetry={telemetry}
        rppgResult={rppgResult}
        bpResult={bpResult}
        glucoseResult={glucoseResult}
        cholesterolResult={cholesterolResult}
        hrSeries={hrSeries}
        bpSeries={bpSeries}
        glucoseSeries={glucoseSeries}
        cholesterolSeries={cholesterolSeries}
      />

      {/* Research Validation Status & Roadmap */}
      <ResearchValidationSection />
    </div>
  );
}
