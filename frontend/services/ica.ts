import type { RgbSample } from "@/types/health";

export interface IcaExtractionResult {
  signal: number[];
  components: [number[], number[], number[]];
  selectedComponentIndex: number;
  spectralSnr: number;
}

/**
 * 3x3 symmetric Jacobi eigendecomposition for ZCA/PCA whitening.
 */
function eigen3x3Symmetric(mat: number[][]): {
  values: [number, number, number];
  vectors: number[][];
} {
  const a = mat.map((r) => [...r]);
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];

  for (let iter = 0; iter < 25; iter++) {
    let p = 0;
    let q = 1;
    let maxVal = Math.abs(a[0][1]);
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        if (Math.abs(a[i][j]) > maxVal) {
          maxVal = Math.abs(a[i][j]);
          p = i;
          q = j;
        }
      }
    }
    if (maxVal < 1e-10) break;

    const app = a[p][p];
    const aqq = a[q][q];
    const apq = a[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t =
      tau >= 0
        ? 1 / (tau + Math.sqrt(1 + tau * tau))
        : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    a[p][p] = app - t * apq;
    a[q][q] = aqq + t * apq;
    a[p][q] = 0;
    a[q][p] = 0;

    for (let k = 0; k < 3; k++) {
      if (k !== p && k !== q) {
        const akp = a[k][p];
        const akq = a[k][q];
        a[k][p] = c * akp - s * akq;
        a[p][k] = a[k][p];
        a[k][q] = s * akp + c * akq;
        a[q][k] = a[k][q];
      }
      const vkp = v[k][p];
      const vkq = v[k][q];
      v[k][p] = c * vkp - s * vkq;
      v[k][q] = s * vkp + c * vkq;
    }
  }

  return {
    values: [a[0][0], a[1][1], a[2][2]],
    vectors: v,
  };
}

function normalizeMatrixRows3x3(W: number[][]): number[][] {
  // Symmetric orthogonalization: W <- (W * W^T)^(-1/2) * W via Gram-Schmidt
  const out = W.map((r) => [...r]);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < i; j++) {
      const dot =
        out[i][0] * out[j][0] + out[i][1] * out[j][1] + out[i][2] * out[j][2];
      out[i][0] -= dot * out[j][0];
      out[i][1] -= dot * out[j][1];
      out[i][2] -= dot * out[j][2];
    }
    const norm =
      Math.hypot(out[i][0], out[i][1], out[i][2]) || 1;
    out[i][0] /= norm;
    out[i][1] /= norm;
    out[i][2] /= norm;
  }
  return out;
}

function quickBandSnr(sig: number[], fs: number): number {
  const n = sig.length;
  if (n < 16) return 0;
  // Simple DFT over 0.7..3.5 Hz in 0.05 Hz steps
  let maxP = 0;
  let totalP = 1e-12;
  for (let f = 0.7; f <= 3.5; f += 0.05) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * f) / fs;
    for (let t = 0; t < n; t++) {
      re += sig[t] * Math.cos(w * t);
      im -= sig[t] * Math.sin(w * t);
    }
    const p = re * re + im * im;
    totalP += p;
    if (p > maxP) maxP = p;
  }
  return maxP / totalP;
}

/**
 * Experimental 3-channel FastICA rPPG extraction (Poh et al., 2010).
 * Whitens normalized RGB signals and extracts 3 independent components,
 * selecting the component with highest physiological band SNR.
 */
export function extractIcaSignal(
  samples: RgbSample[],
  sampleRateHz = 30
): IcaExtractionResult {
  const n = samples.length;
  if (n < 16) {
    const empty = new Array<number>(n).fill(0);
    return {
      signal: empty,
      components: [empty, empty, empty],
      selectedComponentIndex: 0,
      spectralSnr: 0,
    };
  }

  let rMean = 0;
  let gMean = 0;
  let bMean = 0;
  for (const s of samples) {
    rMean += s.r;
    gMean += s.g;
    bMean += s.b;
  }
  rMean /= n;
  gMean /= n;
  bMean /= n;

  const X: [number[], number[], number[]] = [
    new Array(n),
    new Array(n),
    new Array(n),
  ];
  let rStd = 0;
  let gStd = 0;
  let bStd = 0;
  for (let i = 0; i < n; i++) {
    X[0][i] = samples[i].r - rMean;
    X[1][i] = samples[i].g - gMean;
    X[2][i] = samples[i].b - bMean;
    rStd += X[0][i] * X[0][i];
    gStd += X[1][i] * X[1][i];
    bStd += X[2][i] * X[2][i];
  }
  rStd = Math.sqrt(rStd / n) || 1;
  gStd = Math.sqrt(gStd / n) || 1;
  bStd = Math.sqrt(bStd / n) || 1;
  for (let i = 0; i < n; i++) {
    X[0][i] /= rStd;
    X[1][i] /= gStd;
    X[2][i] /= bStd;
  }

  // 3x3 covariance matrix
  const cov = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i++) {
    for (let j = i; j < 3; j++) {
      let sum = 0;
      for (let t = 0; t < n; t++) sum += X[i][t] * X[j][t];
      cov[i][j] = sum / n;
      cov[j][i] = cov[i][j];
    }
  }

  const { values, vectors } = eigen3x3Symmetric(cov);
  const invSqrt = values.map((v) => 1 / Math.sqrt(Math.max(v, 1e-6)));

  // Whitened Z = D^(-1/2) * E^T * X
  const Z: [number[], number[], number[]] = [
    new Array(n),
    new Array(n),
    new Array(n),
  ];
  for (let t = 0; t < n; t++) {
    for (let i = 0; i < 3; i++) {
      Z[i][t] =
        invSqrt[i] *
        (vectors[0][i] * X[0][t] +
          vectors[1][i] * X[1][t] +
          vectors[2][i] * X[2][t]);
    }
  }

  // FastICA iterations with g(u) = tanh(u)
  let W = normalizeMatrixRows3x3([
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]);

  for (let iter = 0; iter < 30; iter++) {
    const Wnew = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (let i = 0; i < 3; i++) {
      let meanGp = 0;
      const eZg = [0, 0, 0];
      for (let t = 0; t < n; t++) {
        const u = W[i][0] * Z[0][t] + W[i][1] * Z[1][t] + W[i][2] * Z[2][t];
        const g = Math.tanh(u);
        const gp = 1 - g * g;
        meanGp += gp;
        eZg[0] += Z[0][t] * g;
        eZg[1] += Z[1][t] * g;
        eZg[2] += Z[2][t] * g;
      }
      meanGp /= n;
      for (let j = 0; j < 3; j++) {
        Wnew[i][j] = eZg[j] / n - meanGp * W[i][j];
      }
    }
    W = normalizeMatrixRows3x3(Wnew);
  }

  const comps: [number[], number[], number[]] = [
    new Array(n),
    new Array(n),
    new Array(n),
  ];
  for (let i = 0; i < 3; i++) {
    for (let t = 0; t < n; t++) {
      comps[i][t] = W[i][0] * Z[0][t] + W[i][1] * Z[1][t] + W[i][2] * Z[2][t];
    }
  }

  let bestIdx = 0;
  let bestSnr = quickBandSnr(comps[0], sampleRateHz);
  for (let i = 1; i < 3; i++) {
    const snr = quickBandSnr(comps[i], sampleRateHz);
    if (snr > bestSnr) {
      bestSnr = snr;
      bestIdx = i;
    }
  }

  return {
    signal: comps[bestIdx],
    components: comps,
    selectedComponentIndex: bestIdx,
    spectralSnr: Math.round(bestSnr * 1000) / 1000,
  };
}

