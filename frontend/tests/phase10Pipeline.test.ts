import { describe, expect, it } from "vitest";
import {
  computeFilteredIbiBpm,
  estimateHeartRateFromRoiSamples,
} from "@/services/heartRate";
import { extractGlucoseTemporalFeatures } from "@/services/glucoseResearch";
import { analyzeEyeRegionColorFeatures } from "@/services/cholesterolResearch";
import { extractBpFeaturesFromRoi } from "@/services/bloodPressure";
import type { TimestampedRoiSample } from "@/types/health";

function makeSyntheticSamples(bpm: number, durationSec: number): TimestampedRoiSample[] {
  const fps = 30;
  const total = fps * durationSec;
  const freq = bpm / 60;
  return Array.from({ length: total }, (_, i) => {
    const t = i / fps;
    const pulse = Math.sin(2 * Math.PI * freq * t);
    const rgb = {
      r: 150 + 0.5 * pulse,
      g: 120 + 1.8 * pulse,
      b: 95 + 0.3 * pulse,
    };
    return {
      timestampMs: t * 1000,
      forehead: rgb,
      leftCheek: rgb,
      rightCheek: rgb,
      combined: rgb,
      sixRegionRgb: rgb,
      activeRoiCount: 6,
      luma: 125,
    };
  });
}

describe("Phase 10 — Algorithmic & Integration Verification", () => {
  it("removes IBI outliers via MAD filtering so dicrotic/false peaks do not inflate BPM", () => {
    // 60 BPM = 30 samples/beat at 30 Hz, with two false double-peak outliers
    const peaks = [30, 60, 70, 90, 120, 150, 162, 180, 210, 240];
    const { ibiBpm, outliersRemoved } = computeFilteredIbiBpm(peaks, 30);
    expect(outliersRemoved).toBeGreaterThanOrEqual(2);
    expect(ibiBpm).not.toBeNull();
    expect(Math.abs(ibiBpm! - 60)).toBeLessThanOrEqual(12);
  });

  it("computes rolling-window stability and consistent POS/CHROM/IBI estimates", () => {
    const samples = makeSyntheticSamples(64, 22);
    const res = estimateHeartRateFromRoiSamples(samples);
    expect(res.accepted).toBe(true);
    expect(res.rollingStabilityStdBpm).not.toBeNull();
    expect(res.rollingStabilityStdBpm!).toBeLessThanOrEqual(3.0);
    expect(res.ibiBpm).not.toBeNull();
    expect(Math.abs(res.bpm! - res.ibiBpm!)).toBeLessThanOrEqual(5.0);
  });

  it("validates BP feature vector and aggregates Glucose 5s temporal windows", () => {
    const samples = makeSyntheticSamples(70, 18);
    const bp = extractBpFeaturesFromRoi(samples, 30);
    expect(bp).not.toBeNull();
    expect(bp!.featureVectorValid).toBe(true);

    const glucose = extractGlucoseTemporalFeatures(samples, {
      pulseAmplitude: bp!.meanPulseAmp,
      pulseVariabilityMs: bp!.rmssdMs,
      signalQuality: 80,
    });
    expect(glucose).not.toBeNull();
    expect(glucose!.windowCount).toBeGreaterThanOrEqual(3);
    expect(glucose!.participantCount).toBe(1);
  });

  it("applies lighting normalization to dim eyelid ROIs", () => {
    const width = 30;
    const height = 30;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 90;
      rgba[i + 1] = 75;
      rgba[i + 2] = 65;
      rgba[i + 3] = 255;
    }
    const res = analyzeEyeRegionColorFeatures(
      rgba,
      width,
      height,
      {
        leftEye: { x: 2, y: 2, width: 8, height: 8 },
        rightEye: { x: 15, y: 2, width: 8, height: 8 },
      },
      "fair"
    );
    expect(res.eyeRoiDetected).toBe(true);
    expect(res.lightingNormalized).toBe(true);
  });
});

