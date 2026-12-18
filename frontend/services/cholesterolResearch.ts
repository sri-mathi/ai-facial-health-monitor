import type {
  ModelStatus,
  QualityLevel,
  RoiBox,
  ValidationStatus,
} from "@/types/health";

export type CholesterolTarget =
  | "total_cholesterol"
  | "ldl_cholesterol"
  | "hdl_cholesterol";

export interface EyeRegionColorAnalysis {
  eyeRoiDetected: boolean;
  yellowishCandidatePercent: number;
  candidateRegionCount: number;
  textureContrast: number;
  meanLabB: number;
  leftEyeLabB: number;
  rightEyeLabB: number;
  eyeAsymmetryDelta: number;
  morphCleaned: boolean;
  lightingNormalized: boolean;
  candidatePoints?: { x: number; y: number }[];
  imageQuality: QualityLevel;
}

export interface CholesterolResearchResult {
  target: CholesterolTarget;
  targetLabel: string;
  unit: string;
  estimatedValue: number | null;
  modelStatus: ModelStatus;
  validationStatus: ValidationStatus;
  modelVersion: string;
  cvAnalysis: EyeRegionColorAnalysis | null;
  hardwareRequirement: string;
  scientificNote: string;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function rgbToLabB(r: number, g: number, b: number): number {
  const lin = (c: number) => {
    const cn = c / 255;
    return cn <= 0.04045 ? cn / 12.92 : ((cn + 0.055) / 1.055) ** 2.4;
  };
  const rl = lin(r);
  const gl = lin(g);
  const bl = lin(b);

  // sRGB D65 -> XYZ Y & Z
  const y = (0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl) / 1.0;
  const z = (0.0193339 * rl + 0.119192 * gl + 0.9503041 * bl) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

  return 200 * (f(y) - f(z));
}

function morphStep(
  mask: Uint8Array,
  w: number,
  h: number,
  mode: "erode" | "dilate"
): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let val = mode === "erode" ? 1 : 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          const p =
            nx >= 0 && nx < w && ny >= 0 && ny < h ? mask[ny * w + nx] : 0;
          if (mode === "erode" && p === 0) val = 0;
          if (mode === "dilate" && p === 1) val = 1;
        }
      }
      out[y * w + x] = val;
    }
  }
  return out;
}

function morphOpenClose(mask: Uint8Array, w: number, h: number): Uint8Array {
  // Opening (erode -> dilate) removes isolated noise; Closing (dilate -> erode) fills small gaps
  const opened = morphStep(morphStep(mask, w, h, "erode"), w, h, "dilate");
  return morphStep(morphStep(opened, w, h, "dilate"), w, h, "erode");
}

export function analyzeEyeRegionColorFeatures(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  eyeBoxes: { leftEye: RoiBox; rightEye: RoiBox } | null,
  imageQuality: QualityLevel = "good"
): EyeRegionColorAnalysis {
  if (!eyeBoxes) {
    return {
      eyeRoiDetected: false,
      yellowishCandidatePercent: 0,
      candidateRegionCount: 0,
      textureContrast: 0,
      meanLabB: 0,
      leftEyeLabB: 0,
      rightEyeLabB: 0,
      eyeAsymmetryDelta: 0,
      morphCleaned: false,
      lightingNormalized: false,
      imageQuality: "unknown",
    };
  }

  // Pass 1: Compute mean ROI luminance for lighting normalization
  let preLumaSum = 0;
  let preCount = 0;
  for (const box of [eyeBoxes.leftEye, eyeBoxes.rightEye]) {
    const startX = Math.max(0, Math.floor(box.x));
    const startY = Math.max(0, Math.floor(box.y));
    const endX = Math.min(imageWidth, Math.floor(box.x + box.width));
    const endY = Math.min(imageHeight, Math.floor(box.y + box.height));
    for (let y = startY; y < endY; y++) {
      const rowOffset = y * imageWidth;
      for (let x = startX; x < endX; x++) {
        const idx = (rowOffset + x) * 4;
        preLumaSum += 0.2126 * rgba[idx] + 0.7152 * rgba[idx + 1] + 0.0722 * rgba[idx + 2];
        preCount++;
      }
    }
  }
  const meanPreLuma = preCount > 0 ? preLumaSum / preCount : 128;
  const lumaGain =
    meanPreLuma > 5 ? Math.max(0.7, Math.min(1.4, 130 / meanPreLuma)) : 1.0;

  let totalPixels = 0;
  let yellowPixels = 0;
  let labBSum = 0;
  let lumaSum = 0;
  let lumaSqSum = 0;
  let candidateRegionCount = 0;
  const eyeLabMeans: [number, number] = [0, 0];
  const candidatePoints: { x: number; y: number }[] = [];

  const boxes = [eyeBoxes.leftEye, eyeBoxes.rightEye];
  for (let bIdx = 0; bIdx < boxes.length; bIdx++) {
    const box = boxes[bIdx];
    const startX = Math.max(0, Math.floor(box.x));
    const startY = Math.max(0, Math.floor(box.y));
    const endX = Math.min(imageWidth, Math.floor(box.x + box.width));
    const endY = Math.min(imageHeight, Math.floor(box.y + box.height));
    const bw = Math.max(0, endX - startX);
    const bh = Math.max(0, endY - startY);
    const rawMask = new Uint8Array(bw * bh);
    let boxLabSum = 0;
    let boxCount = 0;

    for (let y = startY; y < endY; y++) {
      const rowOffset = y * imageWidth;
      for (let x = startX; x < endX; x++) {
        const idx = (rowOffset + x) * 4;
        const r = Math.min(255, rgba[idx] * lumaGain);
        const g = Math.min(255, rgba[idx + 1] * lumaGain);
        const b = Math.min(255, rgba[idx + 2] * lumaGain);
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        lumaSum += luma;
        lumaSqSum += luma * luma;

        const [h, s, v] = rgbToHsv(r, g, b);
        const labB = rgbToLabB(r, g, b);
        labBSum += labB;
        boxLabSum += labB;
        boxCount++;
        totalPixels++;

        if (h >= 30 && h <= 70 && s >= 0.2 && v >= 0.24 && labB >= 18) {
          rawMask[(y - startY) * bw + (x - startX)] = 1;
        }
      }
    }

    eyeLabMeans[bIdx] = boxCount > 0 ? boxLabSum / boxCount : 0;
    const mask = bw >= 3 && bh >= 3 ? morphOpenClose(rawMask, bw, bh) : rawMask;
    for (let i = 0; i < mask.length; i++) {
      if (mask[i] === 1) {
        yellowPixels++;
        if (candidatePoints.length < 250) {
          candidatePoints.push({
            x: startX + (i % bw),
            y: startY + Math.floor(i / bw),
          });
        }
      }
    }

    // Connected-component count (4-connectivity, min 4 pixels) for candidate regions
    const visited = new Uint8Array(bw * bh);
    for (let i = 0; i < bw * bh; i++) {
      if (mask[i] === 1 && visited[i] === 0) {
        let size = 0;
        const queue = [i];
        visited[i] = 1;
        while (queue.length > 0) {
          const cur = queue.pop()!;
          size++;
          const cx = cur % bw;
          const cy = Math.floor(cur / bw);
          const neighbors = [
            cx > 0 ? cur - 1 : -1,
            cx + 1 < bw ? cur + 1 : -1,
            cy > 0 ? cur - bw : -1,
            cy + 1 < bh ? cur + bw : -1,
          ];
          for (const nb of neighbors) {
            if (nb >= 0 && mask[nb] === 1 && visited[nb] === 0) {
              visited[nb] = 1;
              queue.push(nb);
            }
          }
        }
        if (size >= 4) candidateRegionCount++;
      }
    }
  }

  if (totalPixels === 0) {
    return {
      eyeRoiDetected: false,
      yellowishCandidatePercent: 0,
      candidateRegionCount: 0,
      textureContrast: 0,
      meanLabB: 0,
      leftEyeLabB: 0,
      rightEyeLabB: 0,
      eyeAsymmetryDelta: 0,
      morphCleaned: false,
      lightingNormalized: false,
      imageQuality: "poor",
    };
  }

  const meanLuma = lumaSum / totalPixels;
  const variance = Math.max(0, lumaSqSum / totalPixels - meanLuma * meanLuma);
  const leftEyeLabB = Math.round(eyeLabMeans[0] * 100) / 100;
  const rightEyeLabB = Math.round(eyeLabMeans[1] * 100) / 100;

  return {
    eyeRoiDetected: true,
    yellowishCandidatePercent: Math.round((yellowPixels / totalPixels) * 1000) / 10,
    candidateRegionCount,
    textureContrast: Math.round(Math.sqrt(variance) * 10) / 10,
    meanLabB: Math.round((labBSum / totalPixels) * 100) / 100,
    leftEyeLabB,
    rightEyeLabB,
    eyeAsymmetryDelta: Math.round(Math.abs(leftEyeLabB - rightEyeLabB) * 100) / 100,
    morphCleaned: true,
    lightingNormalized: true,
    candidatePoints,
    imageQuality,
  };
}

/**
 * Experimental Cholesterol CV + Spectroscopy research module.
 * Never generates LDL, HDL, or Total Cholesterol concentrations from RGB webcam images.
 */
export function evaluateCholesterolResearchModule(
  cvAnalysis: EyeRegionColorAnalysis | null = null,
  target: CholesterolTarget = "total_cholesterol"
): CholesterolResearchResult {
  const targetMeta: Record<CholesterolTarget, string> = {
    total_cholesterol: "Total Cholesterol (separate lipid target)",
    ldl_cholesterol: "LDL Cholesterol (separate lipid target)",
    hdl_cholesterol: "HDL Cholesterol (separate lipid target)",
  };

  return {
    target,
    targetLabel: targetMeta[target],
    unit: "mg/dL (Lipid Panel)",
    estimatedValue: null,
    modelStatus: "research_simulation",
    validationStatus: "research_only",
    modelVersion: "0.2.0-cv-lipid",
    cvAnalysis,
    hardwareRequirement:
      "NIR, Raman, or diffuse reflectance spectroscopy sensor + paired lab lipid dataset required",
    scientificNote:
      "Eyelid HSV/Lab candidate analysis does NOT determine serum cholesterol. RGB webcams cannot measure LDL, HDL, or Total Cholesterol.",
  };
}
