import { extractPosSignal } from "@/services/pos";
import { extractChromSignal } from "@/services/chrom";
import { extractIcaSignal } from "@/services/ica";
import {
  applyHannWindow,
  bandpassFilter,
  detrendSignal,
  resampleToUniformGrid,
} from "@/services/filtering";
import {
  computeSignalQualityIndex,
  type SpectrumBin,
} from "@/services/signalQuality";
import type { TimestampedRoiSample } from "@/types/health";

export interface RppgConfig {
  targetSampleRateHz?: number;
  lowCutHz?: number;
  highCutHz?: number;
  minDurationSeconds?: number;
  minSqiThreshold?: number;
}

export interface RppgAnalysisResult {
  bpm: number | null;
  posBpm: number | null;
  chromBpm: number | null;
  icaBpm: number | null;
  icaSpectralSnr: number | null;
  icaDeltaBpm: number | null;
  icaDisagreement: boolean;
  posDeltaBpm: number | null;
  chromDeltaBpm: number | null;
  ibiBpm: number | null;
  ibiAgreementDeltaBpm: number | null;
  peakReliability: "reliable" | "moderate" | "unreliable";
  ibiOutliersRemoved: number;
  rollingStabilityStdBpm: number | null;
  posChromDiffBpm: number | null;
  sqi: number;
  sqiLabel: "Low" | "Moderate" | "Good";
  confidence: number;
  accepted: boolean;
  rejectionReason: string | null;
  durationSeconds: number;
  waveform: { timeSec: number; pos: number; chrom: number }[];
  spectrum: { freqHz: number; bpm: number; power: number }[];
}

function nextPowerOf2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/**
 * Iterative Radix-2 Cooley-Tukey FFT (real input -> magnitude squared spectrum).
 */
export function computePowerSpectrum(
  signal: number[],
  sampleRateHz: number,
  lowCutHz = 0.7,
  highCutHz = 3.5
): SpectrumBin[] {
  const nfft = nextPowerOf2(Math.max(2048, signal.length));
  const re = new Float64Array(nfft);
  const im = new Float64Array(nfft);

  const windowed = applyHannWindow(signal);
  for (let i = 0; i < windowed.length; i++) {
    re[i] = windowed[i];
  }

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < nfft; i++) {
    let bit = nfft >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  // Butterfly stages
  for (let len = 2; len <= nfft; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(angle);
    const wlenIm = Math.sin(angle);
    for (let i = 0; i < nfft; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;

        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;

        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }

  const bins: SpectrumBin[] = [];
  const halfN = nfft >> 1;
  for (let k = 1; k < halfN; k++) {
    const freqHz = (k * sampleRateHz) / nfft;
    if (freqHz >= lowCutHz && freqHz <= highCutHz) {
      const power = re[k] * re[k] + im[k] * im[k];
      bins.push({ freqHz, power });
    }
  }
  return bins;
}

export function findDominantFrequency(spectrum: SpectrumBin[]): {
  peakFreqHz: number;
  peakPower: number;
} {
  if (spectrum.length === 0) {
    return { peakFreqHz: 0, peakPower: 0 };
  }

  let bestIdx = 0;
  for (let i = 1; i < spectrum.length; i++) {
    if (spectrum[i].power > spectrum[bestIdx].power) {
      bestIdx = i;
    }
  }

  // Parabolic interpolation for sub-bin accuracy
  if (bestIdx > 0 && bestIdx < spectrum.length - 1) {
    const y0 = spectrum[bestIdx - 1].power;
    const y1 = spectrum[bestIdx].power;
    const y2 = spectrum[bestIdx + 1].power;
    const denom = 2 * (y0 - 2 * y1 + y2);
    if (Math.abs(denom) > 1e-12) {
      const delta = (y0 - y2) / denom;
      const df = spectrum[1].freqHz - spectrum[0].freqHz;
      return {
        peakFreqHz: spectrum[bestIdx].freqHz + delta * df,
        peakPower: y1,
      };
    }
  }

  return {
    peakFreqHz: spectrum[bestIdx].freqHz,
    peakPower: spectrum[bestIdx].power,
  };
}

function median(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Robust time-domain systolic peak detection with:
 * - Motion-artifact segment rejection (local RMS > 3x median RMS)
 * - Adaptive local thresholding (rolling mean + 0.55 * rolling std)
 * - Physiological refractory distance
 */
export function detectPulsePeaks(
  signal: number[],
  sampleRateHz: number,
  minPeakDistanceSec = 0.42
): number[] {
  if (signal.length < 10) return [];
  const minDist = Math.max(1, Math.round(minPeakDistanceSec * sampleRateHz));
  const winLen = Math.max(10, Math.round(1.5 * sampleRateHz));

  // Compute 1s block RMS values for motion-artifact rejection
  const blockLen = Math.max(5, Math.round(sampleRateHz));
  const blockRms: number[] = [];
  for (let start = 0; start < signal.length; start += blockLen) {
    const end = Math.min(signal.length, start + blockLen);
    let sq = 0;
    for (let i = start; i < end; i++) sq += signal[i] * signal[i];
    blockRms.push(Math.sqrt(sq / (end - start)));
  }
  const medRms = median(blockRms) || 1e-6;
  const artifactLimit = medRms * 3.0;

  const peaks: number[] = [];
  const halfWin = Math.floor(winLen / 2);

  for (let i = 1; i < signal.length - 1; i++) {
    const blockIdx = Math.floor(i / blockLen);
    if (blockRms[blockIdx] > artifactLimit) continue;

    if (signal[i] <= signal[i - 1] || signal[i] < signal[i + 1]) continue;

    const wStart = Math.max(0, i - halfWin);
    const wEnd = Math.min(signal.length, i + halfWin);
    let sum = 0;
    for (let k = wStart; k < wEnd; k++) sum += signal[k];
    const localMean = sum / (wEnd - wStart);

    let varSum = 0;
    for (let k = wStart; k < wEnd; k++) {
      const d = signal[k] - localMean;
      varSum += d * d;
    }
    const localStd = Math.sqrt(varSum / (wEnd - wStart));
    const adaptiveThresh = localMean + 0.5 * localStd;

    if (signal[i] > adaptiveThresh) {
      if (peaks.length === 0 || i - peaks[peaks.length - 1] >= minDist) {
        peaks.push(i);
      } else if (signal[i] > signal[peaks[peaks.length - 1]]) {
        peaks[peaks.length - 1] = i;
      }
    }
  }
  return peaks;
}

export function computeFilteredIbiBpm(
  peaks: number[],
  sampleRateHz: number
): { ibiBpm: number | null; outliersRemoved: number } {
  if (peaks.length < 3 || sampleRateHz <= 0) {
    return { ibiBpm: null, outliersRemoved: 0 };
  }

  const rawIbis: number[] = [];
  for (let i = 1; i < peaks.length; i++) {
    const ibi = (peaks[i] - peaks[i - 1]) / sampleRateHz;
    if (ibi >= 0.35 && ibi <= 1.5) {
      rawIbis.push(ibi);
    }
  }
  if (rawIbis.length < 2) {
    return { ibiBpm: null, outliersRemoved: Math.max(0, peaks.length - 1 - rawIbis.length) };
  }

  const med = median(rawIbis);
  const absDevs = rawIbis.map((v) => Math.abs(v - med));
  const mad = median(absDevs) || med * 0.1;

  const cleanIbis = rawIbis.filter(
    (v) => Math.abs(v - med) <= Math.max(2.5 * mad, med * 0.25)
  );
  const outliersRemoved = peaks.length - 1 - cleanIbis.length;

  if (cleanIbis.length < 2) {
    return { ibiBpm: null, outliersRemoved };
  }

  const meanIbi = cleanIbis.reduce((a, b) => a + b, 0) / cleanIbis.length;
  return {
    ibiBpm: meanIbi > 0 ? Math.round((60 / meanIbi) * 10) / 10 : null,
    outliersRemoved,
  };
}

function signalStd(arr: number[]): number {
  if (arr.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  const mean = sum / arr.length;
  let sq = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - mean;
    sq += d * d;
  }
  return Math.sqrt(sq / arr.length);
}

/**
 * End-to-end Phase 3 rPPG heart-rate estimation from timestamped ROI RGB samples.
 */
export function estimateHeartRateFromRoiSamples(
  rawSamples: TimestampedRoiSample[],
  config: RppgConfig = {}
): RppgAnalysisResult {
  const targetFs = config.targetSampleRateHz ?? 30;
  const lowCutHz = config.lowCutHz ?? 0.7;
  const highCutHz = config.highCutHz ?? 3.5;

  const uniform = resampleToUniformGrid(rawSamples, targetFs);
  if (uniform.samples.length < targetFs * 4) {
    return {
      bpm: null,
      posBpm: null,
      chromBpm: null,
      icaBpm: null,
      icaSpectralSnr: null,
      icaDeltaBpm: null,
      icaDisagreement: false,
      posDeltaBpm: null,
      chromDeltaBpm: null,
      ibiBpm: null,
      ibiAgreementDeltaBpm: null,
      peakReliability: "unreliable",
      ibiOutliersRemoved: 0,
      rollingStabilityStdBpm: null,
      posChromDiffBpm: null,
      sqi: 0,
      sqiLabel: "Low",
      confidence: 0,
      accepted: false,
      rejectionReason: `Insufficient samples (${uniform.durationSeconds.toFixed(1)}s captured).`,
      durationSeconds: uniform.durationSeconds,
      waveform: [],
      spectrum: [],
    };
  }

  const posRaw = extractPosSignal(uniform.samples, targetFs);
  const chromRaw = extractChromSignal(uniform.samples, targetFs);
  const icaRes = extractIcaSignal(uniform.samples, targetFs);

  const posFiltered = bandpassFilter(
    detrendSignal(posRaw, Math.round(targetFs)),
    targetFs,
    lowCutHz,
    highCutHz
  );
  const chromFiltered = bandpassFilter(
    detrendSignal(chromRaw, Math.round(targetFs)),
    targetFs,
    lowCutHz,
    highCutHz
  );
  const icaFiltered = bandpassFilter(
    detrendSignal(icaRes.signal, Math.round(targetFs)),
    targetFs,
    lowCutHz,
    highCutHz
  );

  const posSpectrum = computePowerSpectrum(
    posFiltered,
    targetFs,
    lowCutHz,
    highCutHz
  );
  const chromSpectrum = computePowerSpectrum(
    chromFiltered,
    targetFs,
    lowCutHz,
    highCutHz
  );
  const icaSpectrum = computePowerSpectrum(
    icaFiltered,
    targetFs,
    lowCutHz,
    highCutHz
  );

  const posPeak = findDominantFrequency(posSpectrum);
  const chromPeak = findDominantFrequency(chromSpectrum);
  const icaPeak = findDominantFrequency(icaSpectrum);

  const posBpm = Math.round(posPeak.peakFreqHz * 60 * 10) / 10;
  const chromBpm = Math.round(chromPeak.peakFreqHz * 60 * 10) / 10;
  const icaBpm =
    icaRes.spectralSnr >= 0.12
      ? Math.round(icaPeak.peakFreqHz * 60 * 10) / 10
      : null;
  const posChromDiffBpm = Math.round(Math.abs(posBpm - chromBpm) * 10) / 10;

  // Guide refractory period using consensus FFT period to prevent double-peak dicrotic triggers
  const consensusHz = (posPeak.peakFreqHz + chromPeak.peakFreqHz) / 2;
  const refractorySec =
    consensusHz >= 0.7 && consensusHz <= 3.5
      ? Math.max(0.38, Math.min(0.7, 0.62 / consensusHz))
      : 0.42;

  const peaks = detectPulsePeaks(posFiltered, targetFs, refractorySec);
  const { ibiBpm, outliersRemoved: ibiOutliersRemoved } = computeFilteredIbiBpm(
    peaks,
    targetFs
  );

  // Rolling-window stability analysis (10s windows stepped by 5s)
  let rollingStabilityStdBpm: number | null = null;
  const rollWin = Math.round(10 * targetFs);
  const rollStep = Math.round(5 * targetFs);
  if (posFiltered.length >= rollWin + rollStep) {
    const winBpms: number[] = [];
    for (let s = 0; s <= posFiltered.length - rollWin; s += rollStep) {
      const segSpec = computePowerSpectrum(
        posFiltered.slice(s, s + rollWin),
        targetFs,
        lowCutHz,
        highCutHz
      );
      const segPeak = findDominantFrequency(segSpec);
      if (segPeak.peakFreqHz > 0) winBpms.push(segPeak.peakFreqHz * 60);
    }
    if (winBpms.length >= 2) {
      rollingStabilityStdBpm = Math.round(signalStd(winBpms) * 10) / 10;
    }
  }

  const sqiResult = computeSignalQualityIndex({
    spectrum: posSpectrum,
    peakFreqHz: posPeak.peakFreqHz,
    posBpm,
    chromBpm,
    durationSeconds: uniform.durationSeconds,
    signalStd: signalStd(posFiltered),
    minDurationSeconds: config.minDurationSeconds,
    minSqiThreshold: config.minSqiThreshold,
  });

  // Downsample waveform for clean Recharts rendering (~10 Hz)
  const step = Math.max(1, Math.floor(targetFs / 10));
  const waveform: { timeSec: number; pos: number; chrom: number }[] = [];
  for (let i = 0; i < posFiltered.length; i += step) {
    waveform.push({
      timeSec: Math.round((i / targetFs) * 10) / 10,
      pos: Math.round(posFiltered[i] * 10000) / 10000,
      chrom: Math.round(chromFiltered[i] * 10000) / 10000,
    });
  }

  const spectrum = posSpectrum.map((b) => ({
    freqHz: Math.round(b.freqHz * 100) / 100,
    bpm: Math.round(b.freqHz * 60 * 10) / 10,
    power: b.power,
  }));

  // Do not average inconsistent POS & CHROM estimates blindly; never force IBI & FFT to agree
  const estimatesConsistent = posChromDiffBpm <= 12;
  const fftBpm = Math.round(((posBpm + chromBpm) / 2) * 10) / 10;
  const ibiAgreementDeltaBpm =
    ibiBpm !== null ? Math.round(Math.abs(fftBpm - ibiBpm) * 10) / 10 : null;
  const peakReliability: "reliable" | "moderate" | "unreliable" =
    ibiAgreementDeltaBpm === null
      ? "unreliable"
      : ibiAgreementDeltaBpm <= 10
      ? "reliable"
      : ibiAgreementDeltaBpm <= 18
      ? "moderate"
      : "unreliable";

  const accepted =
    sqiResult.accepted &&
    estimatesConsistent &&
    !(peakReliability === "unreliable" && sqiResult.sqi < 50);

  const rejectionReason = !sqiResult.accepted
    ? sqiResult.rejectionReason
    : !estimatesConsistent
    ? `POS (${posBpm}) and CHROM (${chromBpm}) estimates diverged by ${posChromDiffBpm} BPM.`
    : !accepted
    ? `Unreliable IBI vs FFT discrepancy (${ibiAgreementDeltaBpm} BPM) with moderate SQI (${sqiResult.sqi}%).`
    : null;

  const combinedBpm = accepted ? fftBpm : null;
  const sqiLabel: "Low" | "Moderate" | "Good" =
    sqiResult.sqi >= 65 ? "Good" : sqiResult.sqi >= 35 ? "Moderate" : "Low";
  const posDeltaBpm =
    combinedBpm !== null ? Math.round(Math.abs(posBpm - combinedBpm) * 10) / 10 : null;
  const chromDeltaBpm =
    combinedBpm !== null ? Math.round(Math.abs(chromBpm - combinedBpm) * 10) / 10 : null;
  const icaDeltaBpm =
    icaBpm !== null ? Math.round(Math.abs(icaBpm - fftBpm) * 10) / 10 : null;
  const icaDisagreement = icaDeltaBpm !== null && icaDeltaBpm > 12;

  return {
    bpm: combinedBpm,
    posBpm,
    chromBpm,
    icaBpm,
    icaSpectralSnr: icaRes.spectralSnr,
    icaDeltaBpm,
    icaDisagreement,
    posDeltaBpm,
    chromDeltaBpm,
    ibiBpm,
    ibiAgreementDeltaBpm,
    peakReliability,
    ibiOutliersRemoved,
    rollingStabilityStdBpm,
    posChromDiffBpm,
    sqi: sqiResult.sqi,
    sqiLabel,
    confidence: Math.round((sqiResult.sqi / 100) * 1000) / 1000,
    accepted,
    rejectionReason,
    durationSeconds: Math.round(uniform.durationSeconds * 10) / 10,
    waveform,
    spectrum,
  };
}

