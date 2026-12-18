import { extractPosSignal } from "@/services/pos";
import {
  bandpassFilter,
  detrendSignal,
  resampleToUniformGrid,
} from "@/services/filtering";
import {
  computePowerSpectrum,
  detectPulsePeaks,
  findDominantFrequency,
} from "@/services/heartRate";
import type { ModelStatus, TimestampedRoiSample, ValidationStatus } from "@/types/health";

export interface BpMorphologyFeatures {
  meanIbiSec: number;
  sdnnMs: number;
  rmssdMs: number;
  meanPulseAmp: number;
  meanCrestTimeSec: number;
  systolicRiseTimeSec: number;
  diastolicDecayTimeSec: number;
  meanHalfWidthSec: number;
  pulseArea: number;
  dicroticNotchDetectedRate: number;
  pulseMorphologyIndex: number; // 0-100 dimensionless waveform index (NOT mmHg)
  acDcR: number;
  acDcG: number;
  acDcB: number;
  beatCount: number;
  validBeatCount: number;
  rejectedBeatCount: number;
  isSignalValid: boolean;
  featureVectorValid: boolean;
}

export interface BpModelArtifact {
  modelName: string;
  version: string;
  validatedOnDataset: string;
  predict: (features: BpMorphologyFeatures) => { sbp: number; dbp: number };
}

export interface BpInferenceResult {
  sbp: number | null;
  dbp: number | null;
  modelStatus: ModelStatus;
  validationStatus: ValidationStatus;
  modelVersion: string;
  features: BpMorphologyFeatures | null;
  reason: string;
}

function medianVal(arr: number[]): number {
  if (arr.length === 0) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

export function extractBpFeaturesFromRoi(
  rawSamples: TimestampedRoiSample[],
  targetFs = 30,
  signalQuality: number | null = null
): BpMorphologyFeatures | null {
  const uniform = resampleToUniformGrid(rawSamples, targetFs);
  if (uniform.samples.length < targetFs * 5) {
    return null;
  }

  const pos = extractPosSignal(uniform.samples, targetFs);
  const filtered = bandpassFilter(
    detrendSignal(pos, Math.round(targetFs)),
    targetFs,
    0.7,
    3.5
  );

  // Use FFT consensus frequency to set physiological refractory period and avoid dicrotic double-peaks
  const spec = computePowerSpectrum(filtered, targetFs, 0.7, 3.5);
  const { peakFreqHz } = findDominantFrequency(spec);
  const refractorySec =
    peakFreqHz >= 0.7 && peakFreqHz <= 3.5
      ? Math.max(0.4, Math.min(0.7, 0.62 / peakFreqHz))
      : 0.45;

  const peaks = detectPulsePeaks(filtered, targetFs, refractorySec);
  if (peaks.length < 3) {
    return null;
  }

  // Pairwise IBIs with physiological bounds & MAD outlier rejection
  const rawIbis: { idx: number; ibi: number }[] = [];
  for (let i = 1; i < peaks.length; i++) {
    const ibi = (peaks[i] - peaks[i - 1]) / targetFs;
    if (ibi >= 0.35 && ibi <= 1.5) {
      rawIbis.push({ idx: i - 1, ibi });
    }
  }

  const med = medianVal(rawIbis.map((x) => x.ibi));
  const mad = medianVal(rawIbis.map((x) => Math.abs(x.ibi - med))) || med * 0.1;
  const maxDev = Math.max(2.5 * mad, med * 0.25);

  const validIbis: { idx: number; ibi: number }[] = [];
  for (const item of rawIbis) {
    if (Math.abs(item.ibi - med) <= maxDev) {
      validIbis.push(item);
    }
  }

  const totalIntervals = peaks.length - 1;
  const validBeatCount = validIbis.length;
  const rejectedBeatCount = Math.max(0, totalIntervals - validBeatCount);

  const ibiValues = validIbis.map((x) => x.ibi);
  const meanIbiSec =
    ibiValues.length > 0
      ? ibiValues.reduce((a, b) => a + b, 0) / ibiValues.length
      : med || 0;

  let sdnnMs = 0;
  let rmssdMs = 0;
  if (ibiValues.length > 1) {
    const varIbi =
      ibiValues.reduce((acc, v) => acc + (v - meanIbiSec) ** 2, 0) /
      (ibiValues.length - 1);
    sdnnMs = Math.sqrt(varIbi) * 1000;

    // Only compute successive differences across adjacent valid cycles
    const succDiffsSq: number[] = [];
    for (let i = 1; i < validIbis.length; i++) {
      if (validIbis[i].idx === validIbis[i - 1].idx + 1) {
        const d = validIbis[i].ibi - validIbis[i - 1].ibi;
        succDiffsSq.push(d * d);
      }
    }
    if (succDiffsSq.length > 0) {
      rmssdMs =
        Math.sqrt(succDiffsSq.reduce((a, b) => a + b, 0) / succDiffsSq.length) *
        1000;
    }
  }

  const validIdxSet = new Set(validIbis.map((x) => x.idx));
  const amps: number[] = [];
  const riseTimes: number[] = [];
  const decayTimes: number[] = [];
  const widths: number[] = [];
  const areas: number[] = [];
  let notchCount = 0;

  for (let i = 0; i < peaks.length - 1; i++) {
    if (validIdxSet.size > 0 && !validIdxSet.has(i)) continue;
    const pCurr = peaks[i];
    const pNext = peaks[i + 1];
    const segLen = pNext - pCurr;
    if (segLen < 6) continue;

    let troughIdx = 0;
    let troughVal = filtered[pCurr];
    for (let k = 1; k < segLen; k++) {
      if (filtered[pCurr + k] < troughVal) {
        troughVal = filtered[pCurr + k];
        troughIdx = k;
      }
    }

    const peakVal = filtered[pNext];
    const amp = peakVal - troughVal;
    if (amp <= 0) continue;

    amps.push(amp);
    const riseSec = (segLen - troughIdx) / targetFs;
    const decaySec = troughIdx / targetFs;
    riseTimes.push(riseSec);
    decayTimes.push(decaySec);

    const halfLevel = troughVal + 0.5 * amp;
    let aboveHalf = 0;
    let area = 0;
    for (let k = 0; k < segLen; k++) {
      const shifted = Math.max(0, filtered[pCurr + k] - troughVal);
      area += shifted / targetFs;
      if (filtered[pCurr + k] >= halfLevel) aboveHalf++;
    }
    widths.push(aboveHalf / targetFs);
    areas.push(area);

    // Dicrotic notch check: local inflection/minimum in the diastolic decay portion
    let hasNotch = false;
    for (let k = 2; k < Math.max(2, troughIdx - 1); k++) {
      if (
        filtered[pCurr + k] < filtered[pCurr + k - 1] &&
        filtered[pCurr + k] < filtered[pCurr + k + 1]
      ) {
        hasNotch = true;
        break;
      }
    }
    if (hasNotch) notchCount++;
  }

  // AC/DC per RGB channel
  const n = uniform.samples.length;
  let rMean = 0;
  let gMean = 0;
  let bMean = 0;
  for (const s of uniform.samples) {
    rMean += s.r;
    gMean += s.g;
    bMean += s.b;
  }
  rMean = rMean / n || 1;
  gMean = gMean / n || 1;
  bMean = bMean / n || 1;

  let rVar = 0;
  let gVar = 0;
  let bVar = 0;
  for (const s of uniform.samples) {
    rVar += (s.r - rMean) ** 2;
    gVar += (s.g - gMean) ** 2;
    bVar += (s.b - bMean) ** 2;
  }

  const avg = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  const meanCrestTimeSec = avg(riseTimes);
  const meanHalfWidthSec = avg(widths);
  const crestRatio = meanIbiSec > 0 ? meanCrestTimeSec / meanIbiSec : 0.25;
  const widthRatio = meanIbiSec > 0 ? meanHalfWidthSec / meanIbiSec : 0.4;
  // Dimensionless Pulse Morphology Index (0-100) reflecting waveform sharpness & symmetry
  const rawPmi = (1 - Math.min(1, Math.abs(crestRatio - 0.25) * 2)) * 50 +
    (1 - Math.min(1, Math.abs(widthRatio - 0.4) * 1.5)) * 50;
  const pulseMorphologyIndex = Math.round(Math.max(0, Math.min(100, rawPmi)) * 10) / 10;

  return {
    meanIbiSec,
    sdnnMs,
    rmssdMs,
    meanPulseAmp: avg(amps),
    meanCrestTimeSec,
    systolicRiseTimeSec: meanCrestTimeSec,
    diastolicDecayTimeSec: avg(decayTimes),
    meanHalfWidthSec,
    pulseArea: avg(areas),
    dicroticNotchDetectedRate:
      peaks.length > 1 ? Math.round((notchCount / (peaks.length - 1)) * 100) / 100 : 0,
    pulseMorphologyIndex,
    acDcR: Math.sqrt(rVar / n) / rMean,
    acDcG: Math.sqrt(gVar / n) / gMean,
    acDcB: Math.sqrt(bVar / n) / bMean,
    beatCount: peaks.length,
    validBeatCount,
    rejectedBeatCount,
    isSignalValid: signalQuality === null || signalQuality >= 35,
    featureVectorValid:
      validBeatCount >= 2 &&
      meanIbiSec >= 0.4 &&
      meanIbiSec <= 1.5 &&
      meanCrestTimeSec > 0 &&
      avg(decayTimes) > 0,
  };
}

/**
 * Experimental Blood Pressure inference interface.
 * Returns unavailable unless a genuinely trained & validated model artifact is supplied.
 */
export function estimateBloodPressureExperimental(
  features: BpMorphologyFeatures | null,
  modelArtifact: BpModelArtifact | null = null
): BpInferenceResult {
  if (!features) {
    return {
      sbp: null,
      dbp: null,
      modelStatus: "unavailable",
      validationStatus: "unavailable",
      modelVersion: "0.2.0-morphology",
      features: null,
      reason: "Insufficient pulse morphology features extracted.",
    };
  }

  if (!modelArtifact) {
    return {
      sbp: null,
      dbp: null,
      modelStatus: "unavailable",
      validationStatus: "unavailable",
      modelVersion: "0.2.0-morphology",
      features,
      reason:
        "Pulse morphology extracted (RF/XGBoost/SVR untrained — awaiting paired BP dataset).",
    };
  }

  const { sbp, dbp } = modelArtifact.predict(features);
  return {
    sbp: Math.round(sbp),
    dbp: Math.round(dbp),
    modelStatus: "experimental_prediction",
    validationStatus: "experimental",
    modelVersion: modelArtifact.version,
    features,
    reason: `Experimental prediction (${modelArtifact.modelName})`,
  };
}
