import type { RgbSample } from "@/types/health";

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += arr[i];
  return s / arr.length;
}

function std(arr: number[]): number {
  if (arr.length === 0) return 0;
  const m = mean(arr);
  let sumSq = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - m;
    sumSq += d * d;
  }
  return Math.sqrt(sumSq / arr.length);
}

/**
 * Chrominance-based rPPG (CHROM) algorithm (De Haan & Jeanne, 2013).
 * Expects uniformly sampled RGB series at `sampleRateHz`.
 */
export function extractChromSignal(
  samples: RgbSample[],
  sampleRateHz = 30,
  windowSeconds = 1.6
): number[] {
  const n = samples.length;
  if (n < 8) return new Array(n).fill(0);

  const windowLen = Math.max(8, Math.min(n, Math.round(windowSeconds * sampleRateHz)));
  const output = new Array<number>(n).fill(0);

  for (let start = 0; start <= n - windowLen; start++) {
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    for (let i = 0; i < windowLen; i++) {
      const s = samples[start + i];
      rSum += s.r;
      gSum += s.g;
      bSum += s.b;
    }

    const rMean = rSum / windowLen || 1;
    const gMean = gSum / windowLen || 1;
    const bMean = bSum / windowLen || 1;

    const xs = new Array<number>(windowLen);
    const ys = new Array<number>(windowLen);

    for (let i = 0; i < windowLen; i++) {
      const s = samples[start + i];
      const rn = s.r / rMean;
      const gn = s.g / gMean;
      const bn = s.b / bMean;

      xs[i] = 3 * rn - 2 * gn;
      ys[i] = 1.5 * rn + gn - 1.5 * bn;
    }

    const alpha = std(xs) / (std(ys) + 1e-8);
    const h = new Array<number>(windowLen);
    for (let i = 0; i < windowLen; i++) {
      h[i] = xs[i] - alpha * ys[i];
    }

    const hMean = mean(h);
    for (let i = 0; i < windowLen; i++) {
      output[start + i] += h[i] - hMean;
    }
  }

  return output;
}

