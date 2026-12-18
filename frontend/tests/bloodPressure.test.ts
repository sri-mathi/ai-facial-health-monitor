import { describe, expect, it } from "vitest";
import {
  estimateBloodPressureExperimental,
  extractBpFeaturesFromRoi,
} from "@/services/bloodPressure";
import type { TimestampedRoiSample } from "@/types/health";

function makePulseSamples(bpm = 75, durationSec = 15): TimestampedRoiSample[] {
  const fps = 30;
  const total = fps * durationSec;
  const freq = bpm / 60;
  const out: TimestampedRoiSample[] = [];
  for (let i = 0; i < total; i++) {
    const t = i / fps;
    const pulse = Math.sin(2 * Math.PI * freq * t);
    const rgb = {
      r: 155 + 0.6 * pulse,
      g: 120 + 1.8 * pulse,
      b: 100 + 0.3 * pulse,
    };
    out.push({
      timestampMs: t * 1000,
      forehead: rgb,
      leftCheek: rgb,
      rightCheek: rgb,
      combined: rgb,
      luma: 128,
    });
  }
  return out;
}

describe("Phase 4 — Blood Pressure Feature Extraction & Interface", () => {
  it("extracts morphology, PRV, and AC/DC features from rPPG samples", () => {
    const samples = makePulseSamples(75, 15);
    const features = extractBpFeaturesFromRoi(samples, 30);
    expect(features).not.toBeNull();
    expect(features!.beatCount).toBeGreaterThanOrEqual(10);
    expect(features!.meanIbiSec).toBeCloseTo(0.8, 1);
    expect(features!.acDcG).toBeGreaterThan(0);
    expect(features!.meanPulseAmp).toBeGreaterThan(0);
    expect(features!.systolicRiseTimeSec).toBeGreaterThan(0);
    expect(features!.diastolicDecayTimeSec).toBeGreaterThan(0);
    expect(features!.pulseArea).toBeGreaterThan(0);
    expect(features!.pulseMorphologyIndex).toBeGreaterThanOrEqual(0);
    expect(features!.pulseMorphologyIndex).toBeLessThanOrEqual(100);
  });

  it("returns unavailable status and null SBP/DBP when no trained model is loaded", () => {
    const samples = makePulseSamples(75, 15);
    const features = extractBpFeaturesFromRoi(samples, 30);
    const res = estimateBloodPressureExperimental(features, null);
    expect(res.modelStatus).toBe("unavailable");
    expect(res.sbp).toBeNull();
    expect(res.dbp).toBeNull();
    expect(res.features).not.toBeNull();
  });

  it("returns null features for short recordings", () => {
    const samples = makePulseSamples(75, 2);
    expect(extractBpFeaturesFromRoi(samples, 30)).toBeNull();
    const res = estimateBloodPressureExperimental(null, null);
    expect(res.modelStatus).toBe("unavailable");
    expect(res.sbp).toBeNull();
  });
});

