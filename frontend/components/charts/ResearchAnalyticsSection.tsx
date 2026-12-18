"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RppgWaveformChart } from "@/components/charts/RppgWaveformChart";
import type { RppgAnalysisResult } from "@/services/heartRate";
import type { BpInferenceResult } from "@/services/bloodPressure";
import type { GlucoseResearchResult } from "@/services/glucoseResearch";
import type { CholesterolResearchResult } from "@/services/cholesterolResearch";
import type { ScanTelemetry } from "@/types/health";

interface ResearchAnalyticsSectionProps {
  telemetry: ScanTelemetry;
  rppgResult: RppgAnalysisResult | null;
  bpResult: BpInferenceResult | null;
  glucoseResult: GlucoseResearchResult | null;
  cholesterolResult: CholesterolResearchResult | null;
  hrSeries: { label: string; value: number }[];
  bpSeries: { label: string; value: number }[];
  glucoseSeries: { label: string; value: number }[];
  cholesterolSeries: { label: string; value: number }[];
}

export function ResearchAnalyticsSection({
  telemetry,
  rppgResult,
  bpResult,
  glucoseResult,
  cholesterolResult,
  hrSeries,
  bpSeries,
  glucoseSeries,
  cholesterolSeries,
}: ResearchAnalyticsSectionProps) {
  const [expanded, setExpanded] = useState(true);
  const hasAnyData =
    Boolean(rppgResult) ||
    Boolean(bpResult?.features) ||
    Boolean(glucoseResult?.features) ||
    Boolean(cholesterolResult?.cvAnalysis);

  if (!hasAnyData) return null;

  const hrComparisonData = rppgResult
    ? [
        { name: "POS", bpm: rppgResult.posBpm ?? 0 },
        { name: "CHROM", bpm: rppgResult.chromBpm ?? 0 },
        { name: "ICA", bpm: rppgResult.icaBpm ?? 0 },
        { name: "IBI", bpm: rppgResult.ibiBpm ?? 0 },
      ]
    : [];

  return (
    <section className="space-y-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Detailed Research Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Session-synchronized signal processing, optical trends, and
            algorithm comparisons.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="experimental">
            Session {telemetry.sessionId ? telemetry.sessionId.slice(0, 8) : "Local"}
          </Badge>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-white cursor-pointer"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Collapse
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Expand
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <>

      {/* Row 1: rPPG Waveform + POS/CHROM/ICA/IBI Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          {rppgResult && <RppgWaveformChart result={rppgResult} />}
        </div>

        <div className="lg:col-span-5">
          <Card className="h-full border-slate-800/90">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-white">
                POS / CHROM / ICA / IBI Comparison
              </CardTitle>
              <p className="text-xs text-slate-400">
                FFT vs. time-domain estimator agreement (BPM)
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {hrComparisonData.length > 0 ? (
                <>
                  <div className="h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={hrComparisonData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                        <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                        <YAxis stroke="#64748b" fontSize={10} width={34} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0a1226",
                            borderColor: "rgba(34,211,238,0.3)",
                            borderRadius: "10px",
                            fontSize: "11px",
                          }}
                        />
                        <Bar dataKey="bpm" name="BPM" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300 border-t border-slate-800/70 pt-2">
                    <span>
                      POS Δ: {rppgResult?.posDeltaBpm ?? "--"} | CHROM Δ:{" "}
                      {rppgResult?.chromDeltaBpm ?? "--"}
                    </span>
                    <span
                      className={
                        rppgResult?.icaDisagreement ? "text-amber-300" : "text-slate-400"
                      }
                    >
                      {rppgResult?.icaDisagreement
                        ? `ICA Disagreement (Δ${rppgResult.icaDeltaBpm})`
                        : `HR Trend pts: ${hrSeries.length}`}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  Awaiting 8s rPPG baseline...
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Row 2: BP Morphology, Glucose Trends, Eye ROI, SQI History */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-800/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-white">
              BP Pulse Morphology (PMI)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="h-28 w-full">
              {bpSeries.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={bpSeries}>
                    <XAxis dataKey="label" stroke="#64748b" fontSize={9} />
                    <YAxis stroke="#64748b" fontSize={9} width={28} domain={[0, 100]} />
                    <Line type="monotone" dataKey="value" stroke="#22d3ee" dot={false} strokeWidth={1.5} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-[11px] text-slate-500">
                  Collecting PMI series...
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              Valid: {bpResult?.features?.validBeatCount ?? "--"} | Rej:{" "}
              {bpResult?.features?.rejectedBeatCount ?? "--"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-800/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-white">
              Glucose Optical Trend
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="h-28 w-full">
              {glucoseSeries.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={glucoseSeries}>
                    <XAxis dataKey="label" stroke="#64748b" fontSize={9} />
                    <YAxis stroke="#64748b" fontSize={9} width={28} />
                    <Line type="monotone" dataKey="value" stroke="#fbbf24" dot={false} strokeWidth={1.5} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-[11px] text-slate-500">
                  Collecting perfusion series...
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              ROIs: {glucoseResult?.features?.activeRoiCount ?? "--"} | 5s σ:{" "}
              {glucoseResult?.features?.temporalStabilityStd ?? "--"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-800/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-white">
              Eye ROI CIELAB b* Trend
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="h-28 w-full">
              {cholesterolSeries.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cholesterolSeries}>
                    <XAxis dataKey="label" stroke="#64748b" fontSize={9} />
                    <YAxis stroke="#64748b" fontSize={9} width={28} />
                    <Line type="monotone" dataKey="value" stroke="#60a5fa" dot={false} strokeWidth={1.5} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-[11px] text-slate-500">
                  Collecting Lab b* series...
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              L: {cholesterolResult?.cvAnalysis?.leftEyeLabB ?? "--"} | R:{" "}
              {cholesterolResult?.cvAnalysis?.rightEyeLabB ?? "--"} | Δ:{" "}
              {cholesterolResult?.cvAnalysis?.eyeAsymmetryDelta ?? "--"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-800/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-white">
              Signal Quality Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="h-28 w-full">
              {hrSeries.length >= 2 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hrSeries}>
                    <XAxis dataKey="label" stroke="#64748b" fontSize={9} />
                    <YAxis stroke="#64748b" fontSize={9} width={28} domain={["auto", "auto"]} />
                    <Legend wrapperStyle={{ fontSize: "10px" }} />
                    <Line type="monotone" dataKey="value" name="BPM" stroke="#34d399" dot={false} strokeWidth={1.5} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">SQI:</span>
                    <span className="text-cyan-300">{rppgResult?.sqi ?? telemetry.signalQualityIndex ?? "--"}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Samples / Duration:</span>
                    <span className="text-slate-200">{telemetry.sampleCount} / {telemetry.elapsedSeconds}s</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Peak Reliability:</span>
                    <span className="text-slate-200">{rppgResult?.peakReliability ?? "--"}</span>
                  </div>
                </div>
              )}
            </div>
            <p className="text-[10px] text-slate-500">
              Color legend: Cyan = Forehead, Blue = Cheeks, Amber = Eye ROIs &
              yellowish candidates.
            </p>
          </CardContent>
        </Card>
      </div>
        </>
      )}
    </section>
  );
}

