export interface SpectrumBin {
  freqHz: number;
  power: number;
}

export interface SqiResult {
  sqi: number; // 0..100
  snrRatio: number; // 0..1
  algorithmAgreement: number; // 0..1
  accepted: boolean;
  rejectionReason: string | null;
}

/**
 * Compute Signal Quality Index (SQI) using:
 * 1. Spectral SNR: power within peakFreq +/- 0.15 Hz vs total physiological band power.
 * 2. Cross-algorithm agreement between POS and CHROM BPM estimates.
 */
export function computeSignalQualityIndex(params: {
  spectrum: SpectrumBin[];
  peakFreqHz: number;
  posBpm: number;
  chromBpm: number;
  durationSeconds: number;
  signalStd: number;
  minDurationSeconds?: number;
  minSqiThreshold?: number;
}): SqiResult {
  const minDuration = params.minDurationSeconds ?? 8;
  const minSqi = params.minSqiThreshold ?? 35;

  if (params.durationSeconds < minDuration) {
    return {
      sqi: 0,
      snrRatio: 0,
      algorithmAgreement: 0,
      accepted: false,
      rejectionReason: `Recording too short (${params.durationSeconds.toFixed(1)}s < ${minDuration}s minimum).`,
    };
  }

  if (params.signalStd < 1e-6 || params.spectrum.length === 0) {
    return {
      sqi: 0,
      snrRatio: 0,
      algorithmAgreement: 0,
      accepted: false,
      rejectionReason: "Flat or empty pulse signal detected.",
    };
  }

  let peakBandPower = 0;
  let totalBandPower = 0;

  for (const bin of params.spectrum) {
    totalBandPower += bin.power;
    if (Math.abs(bin.freqHz - params.peakFreqHz) <= 0.15) {
      peakBandPower += bin.power;
    }
  }

  const snrRatio = totalBandPower > 0 ? peakBandPower / totalBandPower : 0;
  const bpmDiff = Math.abs(params.posBpm - params.chromBpm);
  const algorithmAgreement = Math.max(0, 1 - bpmDiff / 25);

  const rawSqi = (0.65 * snrRatio + 0.35 * algorithmAgreement) * 100;
  const sqi = Math.round(Math.max(0, Math.min(100, rawSqi)));

  if (sqi < minSqi) {
    return {
      sqi,
      snrRatio,
      algorithmAgreement,
      accepted: false,
      rejectionReason: `Low Signal Quality Index (SQI ${sqi}% < ${minSqi}%). Improve lighting and minimize head motion.`,
    };
  }

  return {
    sqi,
    snrRatio,
    algorithmAgreement,
    accepted: true,
    rejectionReason: null,
  };
}

