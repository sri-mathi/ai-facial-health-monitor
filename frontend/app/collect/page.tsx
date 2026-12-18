"use client";

import { useState } from "react";
import { Download, Save } from "lucide-react";
import { CameraPanel } from "@/components/camera/CameraPanel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useFacialScan } from "@/hooks/useFacialScan";
import {
  buildPairedResearchPayload,
  savePairedResearchSample,
  validatePairedCollectionQuality,
} from "@/services/pairedCollectionService";

export default function PairedCollectPage() {
  const {
    videoRef,
    overlayCanvasRef,
    telemetry,
    rppgResult,
    bpResult,
    glucoseResult,
    cholesterolResult,
    showLandmarks,
    setShowLandmarks,
    startScan,
    stopScan,
  } = useFacialScan(30);

  const [participantCode, setParticipantCode] = useState("P-001");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [refSbp, setRefSbp] = useState("");
  const [refDbp, setRefDbp] = useState("");
  const [refHba1c, setRefHba1c] = useState("");
  const [refTotalChol, setRefTotalChol] = useState("");
  const [refHr, setRefHr] = useState("");
  const [cameraDistanceCm, setCameraDistanceCm] = useState("50");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parseNum = (v: string) => {
    const n = Number(v);
    return v.trim() !== "" && !Number.isNaN(n) ? n : null;
  };

  const currentInput = {
    participantCode,
    consentConfirmed,
    lightingQuality: telemetry.lightingQuality,
    signalQuality: rppgResult?.sqi ?? null,
    rppgBpm: rppgResult?.bpm ?? null,
    bpFeatures: bpResult?.features ?? null,
    glucoseFeatures: glucoseResult?.features ?? null,
    cholesterolCv: cholesterolResult?.cvAnalysis ?? null,
    webcamFps: telemetry.fps,
    durationSec: telemetry.elapsedSeconds,
    faceLocked: telemetry.faceDetected,
    roiVisible: (glucoseResult?.features?.activeRoiCount ?? 0) >= 3,
    cameraDistanceCm: parseNum(cameraDistanceCm),
    refHr: parseNum(refHr),
    refSbp: parseNum(refSbp),
    refDbp: parseNum(refDbp),
    refHba1c: parseNum(refHba1c),
    refTotalChol: parseNum(refTotalChol),
  };

  const qualityReport = validatePairedCollectionQuality(currentInput);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    const res = await savePairedResearchSample(currentInput);
    setSaving(false);
    setStatusMsg(
      res.ok ? "Paired numerical feature record saved." : res.error ?? "Save failed."
    );
  };

  const handleExportJson = () => {
    try {
      const payload = buildPairedResearchPayload(currentInput);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `paired-${participantCode || "sample"}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Export failed.");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-1">
        <Badge variant="research">Phase 9 — Paired Data Collection</Badge>
        <h1 className="text-2xl font-bold text-white">
          Paired Webcam & Reference Research Collection
        </h1>
        <p className="text-sm text-slate-400">
          Capture extracted numerical rPPG/RGB/eyelid features alongside
          validated cuff BP or lab HbA1c/lipid values under pseudonymous IDs.
          No raw video is stored.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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

        <div className="lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Participant Metadata & Reference Labels</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-slate-300">
                      Pseudonymous Participant ID
                    </label>
                    <input
                      type="text"
                      required
                      value={participantCode}
                      onChange={(e) => setParticipantCode(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-300">
                      Live Extracted Summary
                    </label>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs font-mono text-cyan-300">
                      HR: {rppgResult?.bpm ?? "--"} BPM | PMI:{" "}
                      {bpResult?.features?.pulseMorphologyIndex ?? "--"} | ROIs:{" "}
                      {glucoseResult?.features?.activeRoiCount ?? "--"}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Ref HR (BPM)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={refHr}
                      onChange={(e) => setRefHr(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Camera Dist (cm)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={cameraDistanceCm}
                      onChange={(e) => setCameraDistanceCm(e.target.value)}
                      placeholder="50"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Webcam FPS
                    </label>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-xs font-mono text-slate-300">
                      {telemetry.fps} FPS • {telemetry.lightingQuality}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Cuff SBP (mmHg)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={refSbp}
                      onChange={(e) => setRefSbp(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Cuff DBP (mmHg)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={refDbp}
                      onChange={(e) => setRefDbp(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Lab HbA1c (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={refHba1c}
                      onChange={(e) => setRefHba1c(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">
                      Total Chol (mg/dL)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={refTotalChol}
                      onChange={(e) => setRefTotalChol(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentConfirmed}
                    onChange={(e) => setConsentConfirmed(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                  />
                  Participant explicitly consents to storing numerical optical
                  features and reference values under a pseudonymous ID (no raw
                  facial video).
                </label>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-white">
                      Pre-Submission Data Quality Checklist
                    </span>
                    <Badge variant={qualityReport.suitable ? "measured" : "unavailable"}>
                      {qualityReport.suitable ? "Suitable" : "Incomplete / Flagged"}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
                    {qualityReport.checks.map((c) => (
                      <div
                        key={c.id}
                        className={`rounded-lg border px-2 py-1 ${
                          c.passed
                            ? "border-emerald-500/30 bg-emerald-950/20 text-emerald-300"
                            : "border-amber-500/30 bg-amber-950/20 text-amber-300"
                        }`}
                      >
                        <div className="font-medium">{c.label}</div>
                        <div className="text-[10px] opacity-80">{c.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {statusMsg && (
                  <p className="text-xs text-cyan-300">{statusMsg}</p>
                )}

                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={saving}>
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save Paired Record"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleExportJson}
                  >
                    <Download className="h-4 w-4" />
                    Export JSON
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

