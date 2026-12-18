import { describe, expect, it } from "vitest";
import { analyzeEyeRegionColorFeatures } from "@/services/cholesterolResearch";
import {
  computeBoundingBoxForRois,
  shiftRoiBox,
} from "@/services/roiExtraction";
import { extractBpFeaturesFromRoi } from "@/services/bloodPressure";
import type { TimestampedRoiSample } from "@/types/health";

describe("Phase 12 — Morphological Cleaning & L/R Eye Comparison", () => {
  it("applies morphological open/close and computes left/right eye Lab b* asymmetry", () => {
    const width = 40;
    const height = 40;
    const rgba = new Uint8ClampedArray(width * height * 4);

    // Left eye box: neutral skin tone; Right eye box: yellowish tone
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        if (x < 20) {
          rgba[idx] = 150;
          rgba[idx + 1] = 140;
          rgba[idx + 2] = 135;
        } else {
          rgba[idx] = 220;
          rgba[idx + 1] = 195;
          rgba[idx + 2] = 85;
        }
        rgba[idx + 3] = 255;
      }
    }

    const res = analyzeEyeRegionColorFeatures(
      rgba,
      width,
      height,
      {
        leftEye: { x: 2, y: 2, width: 10, height: 10 },
        rightEye: { x: 24, y: 2, width: 10, height: 10 },
      },
      "good"
    );

    expect(res.eyeRoiDetected).toBe(true);
    expect(res.morphCleaned).toBe(true);
    expect(res.rightEyeLabB).toBeGreaterThan(res.leftEyeLabB);
    expect(res.eyeAsymmetryDelta).toBeGreaterThan(5);
    expect(res.candidatePoints?.length).toBeGreaterThan(0);
  });

  it("computes tight ROI bounding box and clean MAD-filtered BP HRV", () => {
    const bbox = computeBoundingBoxForRois(
      [
        { x: 100, y: 80, width: 40, height: 20 },
        { x: 120, y: 150, width: 50, height: 30 },
      ],
      640,
      480
    );
    expect(bbox).toEqual({ x: 100, y: 80, width: 70, height: 100 });
    expect(shiftRoiBox({ x: 120, y: 150, width: 50, height: 30 }, -100, -80)).toEqual({
      x: 20,
      y: 70,
      width: 50,
      height: 30,
    });

    const samples: TimestampedRoiSample[] = Array.from({ length: 450 }, (_, i) => {
      const t = i / 30;
      const pulse = Math.sin(2 * Math.PI * (70 / 60) * t);
      const rgb = { r: 150 + 0.5 * pulse, g: 120 + 2.0 * pulse, b: 95 + 0.2 * pulse };
      return {
        timestampMs: t * 1000,
        forehead: rgb,
        leftCheek: rgb,
        rightCheek: rgb,
        combined: rgb,
        luma: 125,
      };
    });
    const bp = extractBpFeaturesFromRoi(samples, 30, 72);
    expect(bp).not.toBeNull();
    expect(bp!.isSignalValid).toBe(true);
    expect(bp!.validBeatCount).toBeGreaterThanOrEqual(10);
    expect(bp!.rmssdMs).toBeLessThan(50);
    expect(bp!.sdnnMs).toBeLessThan(50);
  });
});

