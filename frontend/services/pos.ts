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
 * Plane-Orthogonal-to-Skin (POS) rPPG algorithm (Wang et al., 2017).
 * Expects uniformly sampled RGB series at `sampleRateHz`.
 */
export function extractPosSignal(
  samples: RgbSample[],
  sampleRateHz = 30,
  windowSeconds = 1.6
): number[] {
  const n = samples.length;
  if (n < 8) return new Array(n).fill(0);

  const windowLen = Math.max(8, Math.min(n, Math.round(windowSeconds * sampleRateHz)));
  const output = new Array<number>(n).fill(0);

  for (let start = 0; start <= n - windowLen; start++) {
    const rWin = new Array<number>(windowLen);
    const gWin = new Array<number>(windowLen);
    const bWin = new Array<number>(windowLen);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    for (let i = 0; i < windowLen; i++) {
      const s = samples[start + i];
      rWin[i] = s.r;
      gWin[i] = s.g;
      bWin[i] = s.b;
      rSum += s.r;
      gSum += s.g;
      bSum += s.b;
    }

    const rMean = rSum / windowLen || 1;
    const gMean = gSum / windowLen || 1;
    const bMean = bSum / windowLen || 1;

    const s1 = new Array<number>(windowLen);
    const s2 = new Array<number>(windowLen);

    for (let i = 0; i < windowLen; i++) {
      const rn = rWin[i] / rMean - 1;
      const gn = gWin[i] / gMean - 1;
      const bn = bWin[i] / bMean - 1;

      s1[i] = gn - bn;
      s2[i] = gn + bn - 2 * rn;
    }

    const alpha = std(s1) / (std(s2) + 1e-8);
    const h = new Array<number>(windowLen);
    for (let i = 0; i < windowLen; i++) {
      h[i] = s1[i] + alpha * s2[i];
    }

    const hMean = mean(h);
    for (let i = 0; i < windowLen; i++) {
      output[start + i] += h[i] - hMean;
    }
  }

  return output;
}

