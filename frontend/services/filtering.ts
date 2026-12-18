import type { RgbSample, TimestampedRoiSample } from "@/types/health";

export interface UniformRgbSeries {
  samples: RgbSample[];
  sampleRateHz: number;
  durationSeconds: number;
}

/**
 * Resample irregular timestamped ROI samples onto a uniform time grid via linear interpolation.
 */
export function resampleToUniformGrid(
  raw: TimestampedRoiSample[],
  targetFs = 30
): UniformRgbSeries {
  if (raw.length < 2) {
    return {
      samples: raw.map((s) => s.combined),
      sampleRateHz: targetFs,
      durationSeconds: 0,
    };
  }

  const t0 = raw[0].timestampMs;
  const tEnd = raw[raw.length - 1].timestampMs;
  const durationMs = tEnd - t0;
  if (durationMs <= 0) {
    return { samples: [], sampleRateHz: targetFs, durationSeconds: 0 };
  }

  const durationSeconds = durationMs / 1000;
  const numSamples = Math.max(2, Math.floor(durationSeconds * targetFs));
  const stepMs = 1000 / targetFs;
  const uniform: RgbSample[] = new Array(numSamples);

  let srcIdx = 0;
  for (let i = 0; i < numSamples; i++) {
    const t = t0 + i * stepMs;
    while (srcIdx < raw.length - 2 && raw[srcIdx + 1].timestampMs < t) {
      srcIdx++;
    }
    const a = raw[srcIdx];
    const b = raw[srcIdx + 1];
    const span = b.timestampMs - a.timestampMs;
    const alpha = span > 0 ? Math.max(0, Math.min(1, (t - a.timestampMs) / span)) : 0;

    uniform[i] = {
      r: a.combined.r + alpha * (b.combined.r - a.combined.r),
      g: a.combined.g + alpha * (b.combined.g - a.combined.g),
      b: a.combined.b + alpha * (b.combined.b - a.combined.b),
    };
  }

  return { samples: uniform, sampleRateHz: targetFs, durationSeconds };
}

/**
 * Remove slow baseline wander using a centered moving-average subtraction.
 */
export function detrendSignal(signal: number[], windowSize = 31): number[] {
  const n = signal.length;
  if (n === 0) return [];
  const half = Math.max(1, Math.floor(windowSize / 2));
  const out = new Array<number>(n);

  // Prefix sum for O(n) moving average
  const prefix = new Array<number>(n + 1);
  prefix[0] = 0;
  for (let i = 0; i < n; i++) {
    prefix[i + 1] = prefix[i] + signal[i];
  }

  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - half);
    const end = Math.min(n - 1, i + half);
    const avg = (prefix[end + 1] - prefix[start]) / (end - start + 1);
    out[i] = signal[i] - avg;
  }

  return out;
}

interface BiquadCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function butterworthLowPassCoeffs(fs: number, fc: number): BiquadCoeffs {
  const ita = 1 / Math.tan((Math.PI * fc) / fs);
  const q = Math.SQRT2;
  const b0 = 1 / (1 + q * ita + ita * ita);
  return {
    b0,
    b1: 2 * b0,
    b2: b0,
    a1: 2 * b0 * (1 - ita * ita),
    a2: b0 * (1 - q * ita + ita * ita),
  };
}

function butterworthHighPassCoeffs(fs: number, fc: number): BiquadCoeffs {
  const ita = Math.tan((Math.PI * fc) / fs);
  const q = Math.SQRT2;
  const b0 = 1 / (1 + q * ita + ita * ita);
  return {
    b0,
    b1: -2 * b0,
    b2: b0,
    a1: 2 * b0 * (ita * ita - 1),
    a2: b0 * (1 - q * ita + ita * ita),
  };
}

function applyBiquad(signal: number[], c: BiquadCoeffs): number[] {
  const n = signal.length;
  const out = new Array<number>(n).fill(0);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  for (let i = 0; i < n; i++) {
    const x0 = signal[i];
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function filtfiltBiquad(signal: number[], c: BiquadCoeffs): number[] {
  if (signal.length < 6) return [...signal];
  const forward = applyBiquad(signal, c);
  const reversed = forward.slice().reverse();
  const backward = applyBiquad(reversed, c);
  return backward.reverse();
}

/**
 * Zero-phase 2nd-order Butterworth bandpass filter (default 0.7–3.5 Hz => 42–210 BPM).
 */
export function bandpassFilter(
  signal: number[],
  sampleRateHz: number,
  lowCutHz = 0.7,
  highCutHz = 3.5
): number[] {
  if (signal.length < 12 || sampleRateHz <= 0) return [...signal];
  const nyquist = sampleRateHz / 2;
  const safeLow = Math.max(0.1, Math.min(lowCutHz, nyquist * 0.8));
  const safeHigh = Math.max(safeLow + 0.2, Math.min(highCutHz, nyquist * 0.95));

  const hp = butterworthHighPassCoeffs(sampleRateHz, safeLow);
  const lp = butterworthLowPassCoeffs(sampleRateHz, safeHigh);

  const highPassed = filtfiltBiquad(signal, hp);
  return filtfiltBiquad(highPassed, lp);
}

export function applyHannWindow(signal: number[]): number[] {
  const n = signal.length;
  if (n < 2) return [...signal];
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    out[i] = signal[i] * w;
  }
  return out;
}

