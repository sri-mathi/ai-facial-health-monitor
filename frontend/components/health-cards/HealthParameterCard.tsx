"use client";

import {
  HeartPulse,
  Gauge,
  Droplets,
  FlaskConical,
  AlertCircle,
  Cpu,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { HealthParameter, ModelStatus, ParameterCardData } from "@/types/health";

const iconMap: Record<HealthParameter, typeof HeartPulse> = {
  heart_rate: HeartPulse,
  blood_pressure: Gauge,
  blood_glucose: Droplets,
  cholesterol: FlaskConical,
};

const accentMap: Record<HealthParameter, string> = {
  heart_rate: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
  blood_pressure: "text-cyan-400 bg-cyan-500/15 border-cyan-500/30",
  blood_glucose: "text-amber-400 bg-amber-500/15 border-amber-500/30",
  cholesterol: "text-blue-400 bg-blue-500/15 border-blue-500/30",
};

const statusBadgeMap: Record<
  ModelStatus,
  { label: string; variant: "measured" | "experimental" | "research" | "unavailable" }
> = {
  measured_estimate: { label: "Live Measured Estimate", variant: "measured" },
  experimental_prediction: { label: "Experimental Feature Analysis", variant: "experimental" },
  research_simulation: { label: "Research Only", variant: "research" },
  unavailable: { label: "Model Unavailable", variant: "unavailable" },
};

interface HealthParameterCardProps {
  data: ParameterCardData;
}

const TERM_TOOLTIPS: { match: string; tip: string }[] = [
  { match: "RMSSD", tip: "Root Mean Square of Successive Differences between adjacent valid heartbeats (ms)." },
  { match: "SDNN", tip: "Standard Deviation of NN (valid beat-to-beat) intervals (ms)." },
  { match: "PMI", tip: "Pulse Morphology Index (0–100 dimensionless waveform score, NOT mmHg)." },
  { match: "b*", tip: "CIELAB b* axis: positive values indicate yellow-amber chrominance; negative values indicate blue." },
  { match: "SQI", tip: "Signal Quality Index (0–100%): combines spectral SNR and POS/CHROM agreement. Not clinical accuracy." },
];

function getMetricTooltip(label: string): string | undefined {
  return TERM_TOOLTIPS.find((t) => label.includes(t.match))?.tip;
}

export function HealthParameterCard({ data }: HealthParameterCardProps) {
  const Icon = iconMap[data.parameter];
  const statusBadge = statusBadgeMap[data.modelStatus];
  const hasNumericValue = data.primaryValue !== null;

  return (
    <Card className="flex h-full flex-col border-slate-800/90 hover:border-cyan-500/35 transition-colors">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${accentMap[data.parameter]}`}
            >
              <Icon className="h-4.5 w-4.5" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold text-white">
                {data.title}
              </CardTitle>
              <p className="text-[11px] text-slate-400">{data.subtitle}</p>
            </div>
          </div>
          <Badge variant={statusBadge.variant} className="shrink-0">
            {statusBadge.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between space-y-3.5">
        <div className="space-y-3">
          {/* Primary Readout OR Experimental Feature Readout */}
          {hasNumericValue ? (
            <div className="rounded-xl border border-emerald-500/25 bg-slate-950/70 p-3.5 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold tracking-tight text-white">
                    {data.primaryValue}
                    {data.secondaryValue !== undefined && data.secondaryValue !== null
                      ? ` / ${data.secondaryValue}`
                      : ""}
                  </span>
                  <span className="text-xs font-medium text-slate-400">
                    {data.unit}
                  </span>
                </div>
                <span className="rounded-md bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  Live rPPG
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {data.predictionTarget}
              </p>
              <div className="h-14 w-full pt-1">
                {data.sparkline && data.sparkline.data.length >= 2 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.sparkline.data}>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0a1226",
                          borderColor: "rgba(52,211,153,0.3)",
                          borderRadius: "8px",
                          fontSize: "10px",
                        }}
                        formatter={(val) => [`${val}`, data.sparkline!.dataLabel]}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={data.sparkline.color}
                        fill={data.sparkline.color}
                        fillOpacity={0.16}
                        strokeWidth={1.5}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-800 text-[10px] text-slate-500">
                    Collecting live BPM trend...
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] pt-0.5">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                  <Cpu className="h-3.5 w-3.5" />
                  {data.statusMessage}
                </span>
                <span className="font-mono text-[10px] uppercase text-slate-400">
                  SQI ≠ Clinical Accuracy
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/65 p-3.5 space-y-2">
              {data.experimentalHeadline ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-2xl font-bold tracking-tight text-cyan-200">
                        {data.experimentalHeadline.value}
                      </span>
                      <span className="text-xs font-medium text-slate-400">
                        {data.experimentalHeadline.unit}
                      </span>
                    </div>
                    <span className="rounded-md bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                      Clinical: Unavailable
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {data.experimentalHeadline.caption}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-2xl font-bold tracking-tight text-slate-300">
                        {data.parameter === "blood_pressure" ? "-- / --" : "--"}
                      </span>
                      <span className="text-xs font-medium text-slate-400">
                        {data.unit}
                      </span>
                    </div>
                    <span className="rounded-md bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                      {data.parameter === "heart_rate"
                        ? "Monitoring / Retry"
                        : "Clinical: Unavailable"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {data.predictionTarget}
                  </p>
                </div>
              )}

              <div className="h-14 w-full pt-1">
                {data.sparkline && data.sparkline.data.length >= 2 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.sparkline.data}>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0a1226",
                          borderColor: "rgba(34,211,238,0.3)",
                          borderRadius: "8px",
                          fontSize: "10px",
                        }}
                        formatter={(val) => [`${val}`, data.sparkline!.dataLabel]}
                      />
                      <Area
                        type="monotone"
                        dataKey="value"
                        stroke={data.sparkline.color}
                        fill={data.sparkline.color}
                        fillOpacity={0.16}
                        strokeWidth={1.5}
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-800 text-[10px] text-slate-500">
                    {data.statusMessage}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                  <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                  {data.statusMessage}
                </span>
                <span className="font-mono text-[10px] uppercase text-slate-400">
                  {data.validationStatus.replace("_", " ")}
                </span>
              </div>
            </div>
          )}

          {/* Computed Algorithm Metrics (real feature outputs) */}
          {data.computedMetrics && data.computedMetrics.length > 0 && (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800/80 bg-slate-900/40 p-2.5">
              {data.computedMetrics.map((m) => {
                const tip = getMetricTooltip(m.label);
                return (
                  <div key={m.label} className="flex flex-col" title={tip}>
                    <span
                      className={`text-[10px] text-slate-400 ${
                        tip ? "underline decoration-dotted decoration-slate-600 cursor-help w-fit" : ""
                      }`}
                    >
                      {m.label}
                    </span>
                    <span className="font-mono text-xs font-medium text-cyan-200">
                      {m.value}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Metadata, SQI Progress & Scientific Limitation */}
        <div className="space-y-2 text-[11px] pt-1">
          <div className="flex items-center justify-between text-slate-400">
            <span>Model Version</span>
            <span className="font-mono text-slate-300">{data.modelVersion}</span>
          </div>
          <div className="space-y-1">
            <div
              className="flex items-center justify-between text-slate-400"
              title={getMetricTooltip("SQI")}
            >
              <span className="underline decoration-dotted decoration-slate-600 cursor-help">
                Signal Quality (SQI)
              </span>
              <span className="font-mono text-slate-300">
                {data.signalQuality !== null
                  ? `${data.signalQuality}% (${
                      data.signalQuality >= 65
                        ? "Good"
                        : data.signalQuality >= 35
                        ? "Moderate"
                        : "Low"
                    })`
                  : "Pending scan"}
              </span>
            </div>
            {data.signalQuality !== null && (
              <Progress value={data.signalQuality} className="h-1.5" />
            )}
          </div>
          <div className="flex items-start gap-1.5 rounded-lg bg-slate-900/60 p-2 text-slate-400 border border-slate-800/60">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
            <span className="leading-snug">{data.limitationNote}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

