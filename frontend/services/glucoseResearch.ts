import type {
  ModelStatus,
  TimestampedRoiSample,
  ValidationStatus,
} from "@/types/health";

export type GlucosePredictionTarget =
  | "hba1c"
  | "diabetes_risk"
  | "glucose_mg_dl";

export interface GlucoseTemporalFeatures {
  rMean: number;
  gMean: number;
  bMean: number;
  gRRatio: number;
  bGRatio: number;
  pulseAmplitude: number;
  pulseVariabilityMs: number;
  signalQuality: number | null;
  perfusionIndex: number; // (AC_g / DC_g) * 100
  activeRoiCount: number;
  windowCount: number;
  temporalStabilityStd: number;
  participantCount: number;
  sampleCount: number;
}

export interface GlucoseResearchResult {
  target: GlucosePredictionTarget;
  targetLabel: string;
  unit: string;
  estimatedValue: number | null;
  modelStatus: ModelStatus;
  validationStatus: ValidationStatus;
  modelVersion: string;
  features: GlucoseTemporalFeatures | null;
  hardwareRequirement: string;
  scientificNote: string;
}

export function extractGlucoseTemporalFeatures(
  samples: TimestampedRoiSample[],
  options?: {
    pulseAmplitude?: number;
    pulseVariabilityMs?: number;
    signalQuality?: number | null;
  }
): GlucoseTemporalFeatures | null {
  if (samples.length < 30) return null;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let roiCountSum = 0;
  for (const s of samples) {
    const src = s.sixRegionRgb ?? s.combined;
    rSum += src.r;
    gSum += src.g;
    bSum += src.b;
    roiCountSum += s.activeRoiCount ?? 3;
  }

  const rMean = rSum / samples.length;
  const gMean = gSum / samples.length || 1;
  const bMean = bSum / samples.length;

  let gVar = 0;
  for (const s of samples) {
    const src = s.sixRegionRgb ?? s.combined;
    gVar += (src.g - gMean) ** 2;
  }
  const gStd = Math.sqrt(gVar / samples.length);
  const perfusionIndex = (gStd / gMean) * 100;

  // Temporal window aggregation (5-second windows)
  const windowRatios: number[] = [];
  const tStart = samples[0].timestampMs;
  let winStart = tStart;
  let wR = 0;
  let wG = 0;
  let wN = 0;
  for (const s of samples) {
    const src = s.sixRegionRgb ?? s.combined;
    if (s.timestampMs - winStart >= 5000 && wN > 0) {
      windowRatios.push(wG / (wR || 1));
      winStart = s.timestampMs;
      wR = 0;
      wG = 0;
      wN = 0;
    }
    wR += src.r;
    wG += src.g;
    wN++;
  }
  if (wN >= 15) {
    windowRatios.push(wG / (wR || 1));
  }
  let temporalStabilityStd = 0;
  if (windowRatios.length >= 2) {
    const m = windowRatios.reduce((a, b) => a + b, 0) / windowRatios.length;
    const v =
      windowRatios.reduce((a, x) => a + (x - m) ** 2, 0) / windowRatios.length;
    temporalStabilityStd = Math.round(Math.sqrt(v) * 10000) / 10000;
  }

  return {
    rMean: Math.round(rMean * 10) / 10,
    gMean: Math.round(gMean * 10) / 10,
    bMean: Math.round(bMean * 10) / 10,
    gRRatio: Math.round((gMean / (rMean || 1)) * 1000) / 1000,
    bGRatio: Math.round((bMean / gMean) * 1000) / 1000,
    pulseAmplitude: Math.round((options?.pulseAmplitude ?? gStd) * 1000) / 1000,
    pulseVariabilityMs: Math.round((options?.pulseVariabilityMs ?? 0) * 10) / 10,
    signalQuality: options?.signalQuality ?? null,
    perfusionIndex: Math.round(perfusionIndex * 1000) / 1000,
    activeRoiCount: Math.round(roiCountSum / samples.length),
    windowCount: windowRatios.length,
    temporalStabilityStd,
    participantCount: 1,
    sampleCount: samples.length,
  };
}

/**
 * Experimental Blood Glucose / HbA1c research module.
 * Never fabricates mg/dL readings from ordinary RGB webcam video.
 */
export function evaluateGlucoseResearchModule(
  samples: TimestampedRoiSample[],
  target: GlucosePredictionTarget = "hba1c",
  options?: {
    pulseAmplitude?: number;
    pulseVariabilityMs?: number;
    signalQuality?: number | null;
  }
): GlucoseResearchResult {
  const features = extractGlucoseTemporalFeatures(samples, options);

  const targetMeta: Record<
    GlucosePredictionTarget,
    { label: string; unit: string; hardware: string }
  > = {
    hba1c: {
      label: "HbA1c (Research Target — not real-time glucose)",
      unit: "%",
      hardware: "Validated facial-video + lab HbA1c dataset required",
    },
    diabetes_risk: {
      label: "Diabetes-Risk Classification (not concentration)",
      unit: "Risk Class",
      hardware: "Validated facial-video + clinical cohort required",
    },
    glucose_mg_dl: {
      label: "Blood Glucose Concentration",
      unit: "mg/dL",
      hardware: "NIR / Raman / Infrared optical spectroscopy hardware required",
    },
  };

  const meta = targetMeta[target];

  return {
    target,
    targetLabel: meta.label,
    unit: meta.unit,
    estimatedValue: null,
    modelStatus: "research_simulation",
    validationStatus: "research_only",
    modelVersion: "0.2.0-optical",
    features,
    hardwareRequirement: meta.hardware,
    scientificNote:
      "Ordinary RGB webcam rPPG does not directly measure blood glucose. Spectroscopy weights are kept strictly separate from RGB features.",
  };
}
