import type {
  NormalizedLandmark,
  RgbSample,
  RoiBox,
  RoiRegions,
  TimestampedRoiSample,
} from "@/types/health";

// MediaPipe FaceMesh / FaceLandmarker canonical indices for skin ROIs
export const FOREHEAD_LANDMARKS = [10, 67, 109, 151, 297, 338] as const;
export const LEFT_CHEEK_LANDMARKS = [50, 116, 117, 118, 123, 147, 187, 205] as const;
export const RIGHT_CHEEK_LANDMARKS = [280, 345, 346, 347, 352, 376, 411, 425] as const;
export const LEFT_EYELID_LANDMARKS = [33, 133, 159, 145, 246, 161, 160, 144] as const;
export const RIGHT_EYELID_LANDMARKS = [362, 263, 386, 374, 466, 388, 387, 373] as const;
export const NOSE_BRIDGE_LANDMARKS = [6, 197, 195, 5, 168] as const;
export const CHIN_LANDMARKS = [152, 148, 176, 377, 400] as const;
export const PERIORAL_LANDMARKS = [164, 0, 393, 167] as const;

export function computeRoiBoxFromLandmarks(
  landmarks: NormalizedLandmark[],
  indices: readonly number[],
  frameWidth: number,
  frameHeight: number,
  paddingRatio = 0.08
): RoiBox | null {
  if (!landmarks || landmarks.length === 0 || frameWidth <= 0 || frameHeight <= 0) {
    return null;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let validCount = 0;

  for (const idx of indices) {
    const lm = landmarks[idx];
    if (!lm || Number.isNaN(lm.x) || Number.isNaN(lm.y)) continue;
    minX = Math.min(minX, lm.x);
    minY = Math.min(minY, lm.y);
    maxX = Math.max(maxX, lm.x);
    maxY = Math.max(maxY, lm.y);
    validCount++;
  }

  if (validCount < 3) {
    return null;
  }

  const rawW = (maxX - minX) * frameWidth;
  const rawH = (maxY - minY) * frameHeight;
  if (rawW < 4 || rawH < 4) {
    return null;
  }

  const padX = rawW * paddingRatio;
  const padY = rawH * paddingRatio;

  const x = Math.max(0, Math.floor(minX * frameWidth - padX));
  const y = Math.max(0, Math.floor(minY * frameHeight - padY));
  const right = Math.min(frameWidth, Math.ceil(maxX * frameWidth + padX));
  const bottom = Math.min(frameHeight, Math.ceil(maxY * frameHeight + padY));

  const width = right - x;
  const height = bottom - y;

  if (width < 4 || height < 4) {
    return null;
  }

  return { x, y, width, height };
}

export function extractRoiRegions(
  landmarks: NormalizedLandmark[],
  frameWidth: number,
  frameHeight: number
): RoiRegions | null {
  const forehead = computeRoiBoxFromLandmarks(
    landmarks,
    FOREHEAD_LANDMARKS,
    frameWidth,
    frameHeight
  );
  const leftCheek = computeRoiBoxFromLandmarks(
    landmarks,
    LEFT_CHEEK_LANDMARKS,
    frameWidth,
    frameHeight
  );
  const rightCheek = computeRoiBoxFromLandmarks(
    landmarks,
    RIGHT_CHEEK_LANDMARKS,
    frameWidth,
    frameHeight
  );

  if (!forehead || !leftCheek || !rightCheek) {
    return null;
  }

  return { forehead, leftCheek, rightCheek };
}

export function extractEyeRegionBoxes(
  landmarks: NormalizedLandmark[],
  frameWidth: number,
  frameHeight: number
): { leftEye: RoiBox; rightEye: RoiBox } | null {
  const leftEye = computeRoiBoxFromLandmarks(
    landmarks,
    LEFT_EYELID_LANDMARKS,
    frameWidth,
    frameHeight,
    0.25
  );
  const rightEye = computeRoiBoxFromLandmarks(
    landmarks,
    RIGHT_EYELID_LANDMARKS,
    frameWidth,
    frameHeight,
    0.25
  );

  if (!leftEye || !rightEye) return null;
  return { leftEye, rightEye };
}

export function extractSixRegionBoxes(
  landmarks: NormalizedLandmark[],
  frameWidth: number,
  frameHeight: number
): RoiBox[] {
  const specs = [
    FOREHEAD_LANDMARKS,
    LEFT_CHEEK_LANDMARKS,
    RIGHT_CHEEK_LANDMARKS,
    NOSE_BRIDGE_LANDMARKS,
    CHIN_LANDMARKS,
    PERIORAL_LANDMARKS,
  ];
  const boxes: RoiBox[] = [];
  for (const idxList of specs) {
    const box = computeRoiBoxFromLandmarks(
      landmarks,
      idxList,
      frameWidth,
      frameHeight
    );
    if (box) boxes.push(box);
  }
  return boxes;
}

export function computeBoundingBoxForRois(
  boxes: RoiBox[],
  frameWidth: number,
  frameHeight: number
): RoiBox | null {
  if (boxes.length === 0 || frameWidth <= 0 || frameHeight <= 0) return null;
  let minX = frameWidth;
  let minY = frameHeight;
  let maxX = 0;
  let maxY = 0;
  for (const b of boxes) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const x = Math.max(0, Math.floor(minX));
  const y = Math.max(0, Math.floor(minY));
  const right = Math.min(frameWidth, Math.ceil(maxX));
  const bottom = Math.min(frameHeight, Math.ceil(maxY));
  if (right <= x || bottom <= y) return null;
  return { x, y, width: right - x, height: bottom - y };
}

export function shiftRoiBox(box: RoiBox, dx: number, dy: number): RoiBox {
  return { x: box.x + dx, y: box.y + dy, width: box.width, height: box.height };
}

export function computeMeanRgbFromBuffer(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  box: RoiBox
): RgbSample {
  const startX = Math.max(0, Math.floor(box.x));
  const startY = Math.max(0, Math.floor(box.y));
  const endX = Math.min(imageWidth, Math.floor(box.x + box.width));
  const endY = Math.min(imageHeight, Math.floor(box.y + box.height));

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  for (let y = startY; y < endY; y++) {
    const rowOffset = y * imageWidth;
    for (let x = startX; x < endX; x++) {
      const idx = (rowOffset + x) * 4;
      sumR += rgba[idx];
      sumG += rgba[idx + 1];
      sumB += rgba[idx + 2];
      count++;
    }
  }

  if (count === 0) {
    return { r: 0, g: 0, b: 0 };
  }

  return {
    r: sumR / count,
    g: sumG / count,
    b: sumB / count,
  };
}

export function computeLuma(rgb: RgbSample): number {
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
}

export function extractTimestampedSample(
  rgba: Uint8ClampedArray,
  imageWidth: number,
  imageHeight: number,
  regions: RoiRegions,
  timestampMs: number,
  extraBoxes: RoiBox[] = []
): TimestampedRoiSample {
  const forehead = computeMeanRgbFromBuffer(
    rgba,
    imageWidth,
    imageHeight,
    regions.forehead
  );
  const leftCheek = computeMeanRgbFromBuffer(
    rgba,
    imageWidth,
    imageHeight,
    regions.leftCheek
  );
  const rightCheek = computeMeanRgbFromBuffer(
    rgba,
    imageWidth,
    imageHeight,
    regions.rightCheek
  );

  const combined: RgbSample = {
    r: (forehead.r + leftCheek.r + rightCheek.r) / 3,
    g: (forehead.g + leftCheek.g + rightCheek.g) / 3,
    b: (forehead.b + leftCheek.b + rightCheek.b) / 3,
  };

  let sixRegionRgb = combined;
  let activeRoiCount = 3;
  if (extraBoxes.length > 0) {
    const extraMeans = extraBoxes.map((b) =>
      computeMeanRgbFromBuffer(rgba, imageWidth, imageHeight, b)
    );
    const all = [forehead, leftCheek, rightCheek, ...extraMeans];
    activeRoiCount = all.length;
    sixRegionRgb = {
      r: all.reduce((s, x) => s + x.r, 0) / all.length,
      g: all.reduce((s, x) => s + x.g, 0) / all.length,
      b: all.reduce((s, x) => s + x.b, 0) / all.length,
    };
  }

  return {
    timestampMs,
    forehead,
    leftCheek,
    rightCheek,
    combined,
    sixRegionRgb,
    activeRoiCount,
    luma: computeLuma(combined),
  };
}

