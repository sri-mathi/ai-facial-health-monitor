import { describe, expect, it } from "vitest";
import {
  FOREHEAD_LANDMARKS,
  LEFT_CHEEK_LANDMARKS,
  RIGHT_CHEEK_LANDMARKS,
  computeMeanRgbFromBuffer,
  extractRoiRegions,
  extractTimestampedSample,
} from "@/services/roiExtraction";
import {
  assessCvFrameQuality,
  assessLightingQuality,
  assessMovementQuality,
  computeLandmarkDisplacement,
} from "@/services/cvQuality";
import type { NormalizedLandmark } from "@/types/health";

function makeMockLandmarks(shiftX = 0, shiftY = 0): NormalizedLandmark[] {
  const landmarks: NormalizedLandmark[] = Array.from({ length: 468 }, () => ({
    x: 0.5 + shiftX,
    y: 0.5 + shiftY,
  }));

  // Forehead cluster
  FOREHEAD_LANDMARKS.forEach((idx, i) => {
    landmarks[idx] = {
      x: 0.4 + (i % 3) * 0.1 + shiftX,
      y: 0.15 + Math.floor(i / 3) * 0.08 + shiftY,
    };
  });

  // Left cheek cluster
  LEFT_CHEEK_LANDMARKS.forEach((idx, i) => {
    landmarks[idx] = {
      x: 0.25 + (i % 3) * 0.06 + shiftX,
      y: 0.5 + Math.floor(i / 3) * 0.06 + shiftY,
    };
  });

  // Right cheek cluster
  RIGHT_CHEEK_LANDMARKS.forEach((idx, i) => {
    landmarks[idx] = {
      x: 0.65 + (i % 3) * 0.06 + shiftX,
      y: 0.5 + Math.floor(i / 3) * 0.06 + shiftY,
    };
  });

  // Anchor landmarks for movement check
  landmarks[1] = { x: 0.5 + shiftX, y: 0.48 + shiftY };
  landmarks[234] = { x: 0.2 + shiftX, y: 0.48 + shiftY };
  landmarks[454] = { x: 0.8 + shiftX, y: 0.48 + shiftY };

  return landmarks;
}

describe("Phase 2 — ROI Extraction & CV Quality", () => {
  it("extracts forehead, left cheek, and right cheek ROI boxes within frame bounds", () => {
    const landmarks = makeMockLandmarks();
    const regions = extractRoiRegions(landmarks, 640, 480);
    expect(regions).not.toBeNull();
    expect(regions!.forehead.width).toBeGreaterThan(10);
    expect(regions!.leftCheek.width).toBeGreaterThan(10);
    expect(regions!.rightCheek.width).toBeGreaterThan(10);
    expect(regions!.forehead.x).toBeGreaterThanOrEqual(0);
    expect(regions!.forehead.y).toBeGreaterThanOrEqual(0);
  });

  it("returns null ROIs when face detection fails (empty landmarks)", () => {
    expect(extractRoiRegions([], 640, 480)).toBeNull();
    const quality = assessCvFrameQuality({
      faceDetected: false,
      luma: 0,
      displacement: 0,
      fps: 30,
    });
    expect(quality.faceDetected).toBe(false);
    expect(quality.lightingQuality).toBe("unknown");
    expect(quality.roiStable).toBe(false);
  });

  it("computes accurate mean RGB and timestamped sample from RGBA buffer", () => {
    const width = 100;
    const height = 100;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 180; // R
      rgba[i + 1] = 120; // G
      rgba[i + 2] = 90; // B
      rgba[i + 3] = 255; // A
    }

    const mean = computeMeanRgbFromBuffer(rgba, width, height, {
      x: 10,
      y: 10,
      width: 20,
      height: 20,
    });
    expect(mean.r).toBeCloseTo(180, 5);
    expect(mean.g).toBeCloseTo(120, 5);
    expect(mean.b).toBeCloseTo(90, 5);

    const landmarks = makeMockLandmarks();
    const regions = extractRoiRegions(landmarks, width, height)!;
    const sample = extractTimestampedSample(rgba, width, height, regions, 1234.5);
    expect(sample.timestampMs).toBe(1234.5);
    expect(sample.combined.g).toBeCloseTo(120, 5);
    expect(sample.luma).toBeGreaterThan(100);
  });

  it("flags poor lighting for dark and overexposed frames", () => {
    expect(assessLightingQuality(20).quality).toBe("poor");
    expect(assessLightingQuality(240).quality).toBe("poor");
    expect(assessLightingQuality(60).quality).toBe("fair");
    expect(assessLightingQuality(130).quality).toBe("good");
  });

  it("detects excessive head movement and marks ROI unstable", () => {
    const prev = makeMockLandmarks(0, 0);
    const still = makeMockLandmarks(0.001, 0.001);
    const bigMove = makeMockLandmarks(0.05, 0.03);

    const smallDelta = computeLandmarkDisplacement(prev, still);
    const bigDelta = computeLandmarkDisplacement(prev, bigMove);

    expect(assessMovementQuality(smallDelta).quality).toBe("good");
    expect(assessMovementQuality(smallDelta).roiStable).toBe(true);

    expect(assessMovementQuality(bigDelta).quality).toBe("poor");
    expect(assessMovementQuality(bigDelta).roiStable).toBe(false);
  });
});

