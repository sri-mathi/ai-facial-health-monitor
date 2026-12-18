"use client";

import type { RefObject } from "react";
import {
  Camera,
  Play,
  Square,
  Sun,
  Move,
  ScanFace,
  Info,
  Eye,
  EyeOff,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { ScanTelemetry } from "@/types/health";

interface CameraPanelProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  overlayCanvasRef: RefObject<HTMLCanvasElement | null>;
  telemetry: ScanTelemetry;
  showLandmarks: boolean;
  onToggleLandmarks: () => void;
  onStartScan: () => void;
  onStopScan: () => void;
}

const qualityBadgeMap = {
  good: { label: "Good", variant: "measured" as const },
  fair: { label: "Fair", variant: "research" as const },
  poor: { label: "Poor", variant: "danger" as const },
  unknown: { label: "Pending", variant: "unavailable" as const },
};

export function CameraPanel({
  videoRef,
  overlayCanvasRef,
  telemetry,
  showLandmarks,
  onToggleLandmarks,
  onStartScan,
  onStopScan,
}: CameraPanelProps) {
  const isActive =
    telemetry.status === "requesting_camera" ||
    telemetry.status === "aligning_face" ||
    telemetry.status === "scanning";

  const lighting = qualityBadgeMap[telemetry.lightingQuality];
  const movement = qualityBadgeMap[telemetry.movementQuality];

  const statusBadge = (() => {
    switch (telemetry.status) {
      case "requesting_camera":
        return { label: "Starting Camera", variant: "experimental" as const };
      case "aligning_face":
        return { label: "Align Face", variant: "research" as const };
      case "scanning":
        return { label: "Collecting rPPG", variant: "measured" as const };
      case "completed":
        return { label: "Capture Complete", variant: "measured" as const };
      case "failed_quality":
        return { label: "Retry: Hold Still & Light", variant: "danger" as const };
      case "error":
        return { label: "Check Camera Access", variant: "danger" as const };
      default:
        return { label: "Ready", variant: "unavailable" as const };
    }
  })();

  return (
    <Card className="overflow-hidden border-slate-800/90">
      <CardHeader className="flex flex-row items-center justify-between border-b border-slate-800/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
            <Camera className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-sm text-white">
              Optical Capture & Face ROI
            </CardTitle>
            <p className="text-xs text-slate-400">
              MediaPipe Face Landmarker • Local Browser
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLandmarks}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors cursor-pointer"
            title="Toggle facial landmark overlay"
          >
            {showLandmarks ? (
              <Eye className="h-3 w-3 text-cyan-400" />
            ) : (
              <EyeOff className="h-3 w-3 text-slate-500" />
            )}
            ROIs
          </button>
          <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {/* Live Webcam Viewport */}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950/90 flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`absolute inset-0 h-full w-full object-cover -scale-x-100 ${
              isActive ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          />
          <canvas
            ref={overlayCanvasRef}
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover -scale-x-100 ${
              isActive ? "opacity-100" : "opacity-0"
            }`}
          />

          {/* Face Positioning Guide */}
          {(!isActive || !telemetry.faceDetected) && (
            <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-dashed border-cyan-400/30 flex items-center justify-center">
              <div className="h-48 w-36 rounded-[44%] border border-cyan-400/45 shadow-[0_0_30px_rgba(34,211,238,0.12)]" />
            </div>
          )}

          {/* Idle / Error / Complete Overlay */}
          {!isActive && (
            <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-sm">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900/90 border border-slate-700/80 text-cyan-300">
                <ScanFace className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-slate-200">
                {telemetry.status === "completed"
                  ? "Facial Video Capture Complete"
                  : telemetry.status === "failed_quality"
                  ? "Scan Quality Too Low — Please Retry"
                  : telemetry.status === "error"
                  ? "Camera Permission Required"
                  : "Position Face Inside Frame"}
              </p>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                {telemetry.errorMessage ??
                  telemetry.lightingReason ??
                  "Center your face in the oval, keep your head still, and use even front lighting."}
              </p>
              {(telemetry.status === "idle" || telemetry.status === "failed_quality") && (
                <ul className="mt-3 space-y-1 text-left text-[11px] text-slate-400 bg-slate-900/75 border border-slate-800 rounded-xl px-3.5 py-2.5">
                  <li>• Sit ~40–60 cm away, centered in the oval</li>
                  <li>• Keep head still & avoid talking for 45s</li>
                  <li>• Use even front lighting (avoid screen flicker/glare)</li>
                </ul>
              )}
            </div>
          )}

          {/* Live HUD Badges */}
          {isActive && (
            <>
              <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex justify-center">
                <span className="rounded-full bg-slate-950/85 border border-cyan-500/35 px-3 py-1 text-[11px] font-medium text-cyan-200 shadow-sm">
                  {telemetry.positionGuidance ?? "Center your face inside the oval"}
                </span>
              </div>
              <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono">
              <span className="rounded-md bg-slate-950/80 border border-slate-800 px-2 py-1 text-cyan-300">
                {telemetry.faceDetected ? "FACE LOCKED" : "NO FACE"}
              </span>
              <span className="rounded-md bg-slate-950/80 border border-slate-800 px-2 py-1 text-slate-300">
                {telemetry.fps ? `${telemetry.fps} FPS` : "-- FPS"} •{" "}
                {telemetry.sampleCount} samples
              </span>
              </div>
            </>
          )}
        </div>

        {/* Guidance / Error Callout */}
        {telemetry.errorMessage ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <span>{telemetry.errorMessage}</span>
          </div>
        ) : (
          telemetry.lightingReason && (
            <p className="text-xs text-slate-300 px-1">
              {telemetry.lightingReason}
            </p>
          )
        )}

        {/* Signal Collection Progress */}
        <div className="space-y-2 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">
              Signal Collection Progress
            </span>
            <span className="font-mono text-cyan-300">
              {telemetry.elapsedSeconds}s / {telemetry.targetDurationSeconds}s (
              {telemetry.progressPercent}%)
            </span>
          </div>
          <Progress value={telemetry.progressPercent} />
        </div>

        {/* Quality Telemetry Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/40 px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-300">
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span>Lighting</span>
            </div>
            <Badge variant={lighting.variant}>{lighting.label}</Badge>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/40 px-3 py-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-300">
              <Move className="h-3.5 w-3.5 text-cyan-400" />
              <span>Stability</span>
            </div>
            <Badge variant={movement.variant}>{movement.label}</Badge>
          </div>

          <div className="col-span-2 sm:col-span-1 flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/40 px-3 py-2">
            <span className="text-xs text-slate-300">SQI</span>
            <span className="font-mono text-xs font-semibold text-cyan-300">
              {telemetry.signalQualityIndex !== null
                ? `${telemetry.signalQualityIndex}%`
                : "--"}
            </span>
          </div>
        </div>

        {/* Active ROI & Capture Telemetry */}
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800/70 bg-slate-950/50 px-3 py-2 text-[11px]">
          <div>
            <span className="text-slate-500 block">Tracking</span>
            <span className="font-mono text-slate-200">
              {telemetry.faceDetected ? "468 Landmarks" : isActive ? "Searching" : "Standby"}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Capture</span>
            <span className="font-mono text-slate-200">
              {telemetry.fps ? `${telemetry.fps} FPS` : "-- FPS"}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Samples</span>
            <span className="font-mono text-slate-200">
              {telemetry.sampleCount} frames
            </span>
          </div>
        </div>

        {/* Compact Session Summary after completion */}
        {(telemetry.status === "completed" || telemetry.status === "failed_quality") && (
          <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 px-3.5 py-2.5 text-xs space-y-1">
            <div className="flex items-center justify-between font-medium text-cyan-200">
              <span>Session Summary</span>
              <span className="font-mono text-[10px] text-slate-400">
                {telemetry.elapsedSeconds}s • {telemetry.sampleCount} samples
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              ROIs: Forehead, Cheeks, 6-Region Optical, L/R Eyelids •{" "}
              {telemetry.status === "completed"
                ? "Ready to save or export report."
                : "Retry in even lighting with minimal motion."}
            </p>
          </div>
        )}

        {/* Scan Controls */}
        <div className="flex items-center gap-3 pt-1">
          <Button
            onClick={onStartScan}
            disabled={isActive}
            className="flex-1"
            size="lg"
          >
            <Play className="h-4 w-4" />
            Start Scan
          </Button>
          <Button
            onClick={onStopScan}
            disabled={!isActive}
            variant="destructive"
            size="lg"
          >
            <Square className="h-4 w-4" />
            Stop
          </Button>
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-slate-900/60 px-3 py-2 text-[11px] text-slate-400 border border-slate-800/60">
          <Info className="h-3.5 w-3.5 shrink-0 text-cyan-400 mt-0.5" />
          <span>
            No raw video is uploaded. Processing runs in-browser; only
            anonymized session metrics are saved if you consent.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
