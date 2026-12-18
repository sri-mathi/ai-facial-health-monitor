"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getFaceLandmarker } from "@/services/faceLandmarker";
import {
  computeBoundingBoxForRois,
  extractEyeRegionBoxes,
  extractRoiRegions,
  extractSixRegionBoxes,
  extractTimestampedSample,
  shiftRoiBox,
} from "@/services/roiExtraction";
import {
  assessCvFrameQuality,
  computeLandmarkDisplacement,
} from "@/services/cvQuality";
import {
  estimateHeartRateFromRoiSamples,
  type RppgAnalysisResult,
} from "@/services/heartRate";
import {
  estimateBloodPressureExperimental,
  extractBpFeaturesFromRoi,
  type BpInferenceResult,
} from "@/services/bloodPressure";
import {
  evaluateGlucoseResearchModule,
  type GlucoseResearchResult,
} from "@/services/glucoseResearch";
import {
  analyzeEyeRegionColorFeatures,
  evaluateCholesterolResearchModule,
  type CholesterolResearchResult,
  type EyeRegionColorAnalysis,
} from "@/services/cholesterolResearch";
import type {
  NormalizedLandmark,
  RoiRegions,
  ScanTelemetry,
  TimestampedRoiSample,
} from "@/types/health";

const DEFAULT_SCAN_DURATION_SECONDS = 45;

const INITIAL_TELEMETRY: ScanTelemetry = {
  sessionId: null,
  lastUpdatedMs: null,
  status: "idle",
  progressPercent: 0,
  elapsedSeconds: 0,
  targetDurationSeconds: DEFAULT_SCAN_DURATION_SECONDS,
  faceDetected: false,
  lightingQuality: "unknown",
  lightingReason: "Awaiting camera start",
  movementQuality: "unknown",
  fps: null,
  signalQualityIndex: null,
  sampleCount: 0,
  errorMessage: null,
};

function drawOverlay(
  canvas: HTMLCanvasElement,
  landmarks: NormalizedLandmark[] | null,
  regions: RoiRegions | null,
  eyeBoxes: { leftEye: { x: number; y: number; width: number; height: number }; rightEye: { x: number; y: number; width: number; height: number } } | null,
  candidatePoints: { x: number; y: number }[] | undefined,
  showLandmarks: boolean
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!landmarks || !regions) return;

  if (showLandmarks) {
    ctx.fillStyle = "rgba(34, 211, 238, 0.55)";
    for (let i = 0; i < landmarks.length; i += 3) {
      const lm = landmarks[i];
      ctx.beginPath();
      ctx.arc(lm.x * canvas.width, lm.y * canvas.height, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (candidatePoints && candidatePoints.length > 0) {
    ctx.fillStyle = "rgba(251, 191, 36, 0.85)";
    for (const pt of candidatePoints) {
      ctx.fillRect(pt.x, pt.y, 2, 2);
    }
  }

  const drawBox = (
    box: { x: number; y: number; width: number; height: number },
    label: string,
    color: string
  ) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.75;
    ctx.strokeRect(box.x, box.y, box.width, box.height);
    // Un-mirror label text because overlay canvas uses CSS -scale-x-100
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = "10px monospace";
    const tx = box.x + box.width - 3;
    const ty = Math.max(11, box.y - 4);
    ctx.translate(tx, ty);
    ctx.scale(-1, 1);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  };

  drawBox(regions.forehead, "Forehead", "#22d3ee");
  drawBox(regions.leftCheek, "L Cheek", "#3b82f6");
  drawBox(regions.rightCheek, "R Cheek", "#3b82f6");
  if (eyeBoxes) {
    drawBox(eyeBoxes.leftEye, "L Eye", "#fbbf24");
    drawBox(eyeBoxes.rightEye, "R Eye", "#fbbf24");
  }
}

export function useFacialScan(targetDurationSeconds = DEFAULT_SCAN_DURATION_SECONDS) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const samplesRef = useRef<TimestampedRoiSample[]>([]);
  const prevLandmarksRef = useRef<NormalizedLandmark[] | null>(null);
  const lastEyeAnalysisRef = useRef<EyeRegionColorAnalysis | null>(null);
  const scanStartMsRef = useRef<number | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const lastFrameMsRef = useRef<number>(0);
  const lastDetectTsRef = useRef<number>(0);
  const lastUiSyncMsRef = useRef<number>(0);
  const lastDspSyncMsRef = useRef<number>(0);
  const lastSqiRef = useRef<number | null>(null);
  const isRunningRef = useRef<boolean>(false);

  const [showLandmarks, setShowLandmarks] = useState(true);
  const showLandmarksRef = useRef(true);
  useEffect(() => {
    showLandmarksRef.current = showLandmarks;
  }, [showLandmarks]);

  const [telemetry, setTelemetry] = useState<ScanTelemetry>({
    ...INITIAL_TELEMETRY,
    targetDurationSeconds,
  });
  const [rppgResult, setRppgResult] = useState<RppgAnalysisResult | null>(null);
  const [bpResult, setBpResult] = useState<BpInferenceResult | null>(null);
  const [glucoseResult, setGlucoseResult] =
    useState<GlucoseResearchResult | null>(null);
  const [cholesterolResult, setCholesterolResult] =
    useState<CholesterolResearchResult | null>(null);
  const [bpSeries, setBpSeries] = useState<{ label: string; value: number }[]>([]);
  const [hrSeries, setHrSeries] = useState<{ label: string; value: number }[]>([]);
  const [glucoseSeries, setGlucoseSeries] = useState<{ label: string; value: number }[]>([]);
  const [cholesterolSeries, setCholesterolSeries] = useState<{ label: string; value: number }[]>([]);

  const stopCameraResources = useCallback(() => {
    isRunningRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext("2d");
      ctx?.clearRect(
        0,
        0,
        overlayCanvasRef.current.width,
        overlayCanvasRef.current.height
      );
    }
  }, []);

  const stopScan = useCallback(() => {
    stopCameraResources();
    prevLandmarksRef.current = null;
    scanStartMsRef.current = null;
    setRppgResult(null);
    setBpResult(null);
    setGlucoseResult(null);
    setCholesterolResult(null);
    setBpSeries([]);
    setHrSeries([]);
    setGlucoseSeries([]);
    setCholesterolSeries([]);
    setTelemetry({
      ...INITIAL_TELEMETRY,
      targetDurationSeconds,
    });
  }, [stopCameraResources, targetDurationSeconds]);

  useEffect(() => {
    return () => {
      stopCameraResources();
    };
  }, [stopCameraResources]);

  const startScan = useCallback(async () => {
    if (isRunningRef.current) return;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setTelemetry((prev) => ({
        ...prev,
        status: "error",
        errorMessage:
          "Webcam API is unavailable. Please use HTTPS or localhost in a supported browser.",
      }));
      return;
    }

    samplesRef.current = [];
    prevLandmarksRef.current = null;
    lastEyeAnalysisRef.current = null;
    scanStartMsRef.current = null;
    lastDspSyncMsRef.current = 0;
    lastSqiRef.current = null;
    sessionIdRef.current =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `scan-${Date.now()}`;
    setRppgResult(null);
    setBpResult(null);
    setGlucoseResult(null);
    setCholesterolResult(null);
    setBpSeries([]);
    setHrSeries([]);
    setGlucoseSeries([]);
    setCholesterolSeries([]);

    setTelemetry({
      ...INITIAL_TELEMETRY,
      sessionId: sessionIdRef.current,
      targetDurationSeconds,
      status: "requesting_camera",
      lightingReason: "Requesting webcam access & loading MediaPipe...",
    });

    try {
      const [stream, landmarker] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        }),
        getFaceLandmarker(),
      ]);

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCameraResources();
        return;
      }

      video.srcObject = stream;
      await video.play();

      if (!captureCanvasRef.current) {
        captureCanvasRef.current = document.createElement("canvas");
      }

      isRunningRef.current = true;
      scanStartMsRef.current = performance.now();
      lastFrameMsRef.current = performance.now();

      setTelemetry((prev) => ({
        ...prev,
        status: "aligning_face",
        lightingReason: "Detecting face & checking illumination...",
      }));

      const processFrame = () => {
        if (!isRunningRef.current || !videoRef.current) return;

        const vid = videoRef.current;
        if (vid.readyState < 2 || vid.videoWidth === 0 || vid.videoHeight === 0) {
          rafRef.current = requestAnimationFrame(processFrame);
          return;
        }

        const nowMs = performance.now();
        const dtMs = nowMs - lastFrameMsRef.current;
        const fps = dtMs > 0 ? Math.round(1000 / dtMs) : null;
        lastFrameMsRef.current = nowMs;

        const width = vid.videoWidth;
        const height = vid.videoHeight;

        const capCanvas = captureCanvasRef.current!;
        if (capCanvas.width !== width || capCanvas.height !== height) {
          capCanvas.width = width;
          capCanvas.height = height;
        }
        const capCtx = capCanvas.getContext("2d", { willReadFrequently: true });
        if (!capCtx) {
          rafRef.current = requestAnimationFrame(processFrame);
          return;
        }

        capCtx.drawImage(vid, 0, 0, width, height);
        const overlay = overlayCanvasRef.current;
        if (overlay && (overlay.width !== width || overlay.height !== height)) {
          overlay.width = width;
          overlay.height = height;
        }

        const detectTs = Math.max(lastDetectTsRef.current + 1, Math.floor(nowMs));
        lastDetectTsRef.current = detectTs;

        // MediaPipe TFLite WASM can emit benign "INFO:" logs to stderr on first inference frame.
        const origConsoleError = console.error;
        console.error = (...args: unknown[]) => {
          const first = typeof args[0] === "string" ? args[0] : "";
          if (first.startsWith("INFO:") || first.includes("TensorFlow Lite XNNPACK")) {
            console.info(...args);
            return;
          }
          origConsoleError(...args);
        };
        let result;
        try {
          result = landmarker.detectForVideo(vid, detectTs);
        } finally {
          console.error = origConsoleError;
        }
        const landmarks = result.faceLandmarks?.[0] ?? null;
        const regions = landmarks
          ? extractRoiRegions(landmarks, width, height)
          : null;
        const eyeBoxes = landmarks
          ? extractEyeRegionBoxes(landmarks, width, height)
          : null;

        if (overlay) {
          drawOverlay(
            overlay,
            landmarks,
            regions,
            eyeBoxes,
            lastEyeAnalysisRef.current?.candidatePoints,
            showLandmarksRef.current
          );
        }

        let luma = 0;
        let displacement = 0;

        if (landmarks && regions) {
          const allBoxes = extractSixRegionBoxes(landmarks, width, height);
          const roiList = [
            regions.forehead,
            regions.leftCheek,
            regions.rightCheek,
            ...allBoxes.slice(3),
            ...(eyeBoxes ? [eyeBoxes.leftEye, eyeBoxes.rightEye] : []),
          ];
          const bbox = computeBoundingBoxForRois(roiList, width, height);
          if (bbox) {
            const subImg = capCtx.getImageData(
              bbox.x,
              bbox.y,
              bbox.width,
              bbox.height
            );
            const shiftedRegions = {
              forehead: shiftRoiBox(regions.forehead, -bbox.x, -bbox.y),
              leftCheek: shiftRoiBox(regions.leftCheek, -bbox.x, -bbox.y),
              rightCheek: shiftRoiBox(regions.rightCheek, -bbox.x, -bbox.y),
            };
            const shiftedExtra = allBoxes
              .slice(3)
              .map((b) => shiftRoiBox(b, -bbox.x, -bbox.y));

            const sample = extractTimestampedSample(
              subImg.data,
              bbox.width,
              bbox.height,
              shiftedRegions,
              nowMs,
              shiftedExtra
            );
            luma = sample.luma;
            displacement = computeLandmarkDisplacement(
              prevLandmarksRef.current,
              landmarks
            );
            prevLandmarksRef.current = landmarks;
            samplesRef.current.push(sample);

            if (eyeBoxes && samplesRef.current.length % 15 === 1) {
              const shiftedEyes = {
                leftEye: shiftRoiBox(eyeBoxes.leftEye, -bbox.x, -bbox.y),
                rightEye: shiftRoiBox(eyeBoxes.rightEye, -bbox.x, -bbox.y),
              };
              const eyeRes = analyzeEyeRegionColorFeatures(
                subImg.data,
                bbox.width,
                bbox.height,
                shiftedEyes,
                assessCvFrameQuality({
                  faceDetected: true,
                  luma,
                  displacement,
                  fps,
                }).lightingQuality
              );
              if (eyeRes.candidatePoints) {
                eyeRes.candidatePoints = eyeRes.candidatePoints.map((pt) => ({
                  x: pt.x + bbox.x,
                  y: pt.y + bbox.y,
                }));
              }
              lastEyeAnalysisRef.current = eyeRes;
            }
          }
        } else {
          prevLandmarksRef.current = null;
        }

        const quality = assessCvFrameQuality({
          faceDetected: Boolean(landmarks && regions),
          luma,
          displacement,
          fps,
          landmarks,
        });

        const startMs = scanStartMsRef.current ?? nowMs;
        const elapsedSeconds = Math.min(
          targetDurationSeconds,
          Math.floor((nowMs - startMs) / 1000)
        );
        const progressPercent = Math.min(
          100,
          Math.round(((nowMs - startMs) / (targetDurationSeconds * 1000)) * 100)
        );

        // Heavy DSP runs every ~2000ms instead of every 250ms to keep webcam FPS high
        if (nowMs - lastDspSyncMsRef.current >= 2000) {
          lastDspSyncMsRef.current = nowMs;

          let liveSqi: number | null = lastSqiRef.current;
          if (elapsedSeconds >= 8 && samplesRef.current.length >= 120) {
            const interimRppg = estimateHeartRateFromRoiSamples(
              samplesRef.current,
              {
                lowCutHz: 0.7,
                highCutHz: 3.5,
                minDurationSeconds: 8,
              }
            );
            liveSqi = interimRppg.sqi;
            lastSqiRef.current = liveSqi;
            setRppgResult(interimRppg);
            if (interimRppg.accepted && interimRppg.bpm !== null) {
              const hrVal = interimRppg.bpm;
              setHrSeries((prev) =>
                [...prev, { label: `${elapsedSeconds}s`, value: hrVal }].slice(
                  -24
                )
              );
            }
          }

          if (samplesRef.current.length >= 30) {
            const liveBpFeat =
              elapsedSeconds >= 6
                ? extractBpFeaturesFromRoi(samplesRef.current, 30, liveSqi)
                : null;
            if (liveBpFeat) {
              setBpResult(estimateBloodPressureExperimental(liveBpFeat, null));
              setBpSeries((prev) =>
                [
                  ...prev,
                  {
                    label: `${elapsedSeconds}s`,
                    value: liveBpFeat.pulseMorphologyIndex,
                  },
                ].slice(-24)
              );
            }
            const liveGlu = evaluateGlucoseResearchModule(
              samplesRef.current,
              "hba1c",
              {
                pulseAmplitude: liveBpFeat?.meanPulseAmp,
                pulseVariabilityMs: liveBpFeat?.rmssdMs,
                signalQuality: liveSqi,
              }
            );
            setGlucoseResult(liveGlu);
            if (liveGlu.features) {
              const gVal = liveGlu.features.perfusionIndex;
              setGlucoseSeries((prev) =>
                [...prev, { label: `${elapsedSeconds}s`, value: gVal }].slice(
                  -24
                )
              );
            }
          }

          if (lastEyeAnalysisRef.current) {
            const eye = lastEyeAnalysisRef.current;
            setCholesterolResult(
              evaluateCholesterolResearchModule(eye, "total_cholesterol")
            );
            if (eye.eyeRoiDetected) {
              setCholesterolSeries((prev) =>
                [...prev, { label: `${elapsedSeconds}s`, value: eye.meanLabB }].slice(-24)
              );
            }
          }
        }

        if (nowMs - lastUiSyncMsRef.current >= 250) {
          lastUiSyncMsRef.current = nowMs;
          setTelemetry({
            sessionId: sessionIdRef.current,
            lastUpdatedMs: Date.now(),
            status: quality.faceDetected ? "scanning" : "aligning_face",
            progressPercent,
            elapsedSeconds,
            targetDurationSeconds,
            faceDetected: quality.faceDetected,
            lightingQuality: quality.lightingQuality,
            lightingReason: quality.lightingReason,
            positionGuidance: quality.positionGuidance,
            movementQuality: quality.movementQuality,
            fps: quality.fps,
            signalQualityIndex: lastSqiRef.current,
            sampleCount: samplesRef.current.length,
            errorMessage: null,
          });
        }

        if (nowMs - startMs >= targetDurationSeconds * 1000) {
          const finalSamples = samplesRef.current;
          const finalCount = finalSamples.length;
          stopCameraResources();

          const finalRppg = estimateHeartRateFromRoiSamples(finalSamples, {
            lowCutHz: 0.7,
            highCutHz: 3.5,
            minDurationSeconds: 10,
            minSqiThreshold: 35,
          });
          setRppgResult(finalRppg);

          const bpFeatures = extractBpFeaturesFromRoi(
            finalSamples,
            30,
            finalRppg.sqi
          );
          setBpResult(estimateBloodPressureExperimental(bpFeatures, null));
          setGlucoseResult(
            evaluateGlucoseResearchModule(finalSamples, "hba1c", {
              pulseAmplitude: bpFeatures?.meanPulseAmp,
              pulseVariabilityMs: bpFeatures?.rmssdMs,
              signalQuality: finalRppg.sqi,
            })
          );
          setCholesterolResult(
            evaluateCholesterolResearchModule(
              lastEyeAnalysisRef.current,
              "total_cholesterol"
            )
          );

          setTelemetry((prev) => ({
            ...prev,
            status: finalRppg.accepted ? "completed" : "failed_quality",
            progressPercent: 100,
            elapsedSeconds: targetDurationSeconds,
            signalQualityIndex: finalRppg.sqi,
            sampleCount: finalCount,
            lightingReason: finalRppg.accepted
              ? `rPPG Heart Rate estimated (${finalRppg.bpm} BPM, SQI ${finalRppg.sqi}%).`
              : finalRppg.rejectionReason ??
                "Signal quality too low. Please reposition your face and retry.",
          }));
          return;
        }

        rafRef.current = requestAnimationFrame(processFrame);
      };

      rafRef.current = requestAnimationFrame(processFrame);
    } catch (err) {
      stopCameraResources();
      const message =
        err instanceof Error
          ? err.message
          : "Unable to access webcam or load MediaPipe Face Landmarker.";
      setTelemetry((prev) => ({
        ...prev,
        status: "error",
        errorMessage: message,
      }));
    }
  }, [stopCameraResources, targetDurationSeconds]);

  return {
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
    getSamples: () => samplesRef.current,
  };
}

