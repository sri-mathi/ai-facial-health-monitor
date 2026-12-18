"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { RppgAnalysisResult } from "@/services/heartRate";

interface RppgWaveformChartProps {
  result: RppgAnalysisResult;
}

export function RppgWaveformChart({ result }: RppgWaveformChartProps) {
  if (result.waveform.length === 0) return null;

  return (
    <Card className="border-slate-800/90">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="text-sm text-white">
            Filtered rPPG Pulse Waveform (0.7–3.5 Hz)
          </CardTitle>
          <p className="text-xs text-slate-400">
            POS ({result.posBpm ?? "--"} BPM) vs CHROM ({result.chromBpm ?? "--"}{" "}
            BPM) • Duration {result.durationSeconds}s
          </p>
        </div>
        <Badge variant={result.accepted ? "measured" : "danger"}>
          SQI {result.sqi}%
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={result.waveform}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis
                dataKey="timeSec"
                stroke="#64748b"
                fontSize={10}
                tickFormatter={(v) => `${v}s`}
              />
              <YAxis stroke="#64748b" fontSize={10} width={36} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0a1226",
                  borderColor: "rgba(34,211,238,0.3)",
                  borderRadius: "10px",
                  fontSize: "11px",
                }}
              />
              <Line
                type="monotone"
                dataKey="pos"
                name="POS"
                stroke="#22d3ee"
                strokeWidth={1.75}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="chrom"
                name="CHROM"
                stroke="#3b82f6"
                strokeWidth={1.25}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

