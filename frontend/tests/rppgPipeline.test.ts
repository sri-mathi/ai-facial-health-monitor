import { describe, expect, it } from "vitest";
import { estimateHeartRateFromRoiSamples } from "@/services/heartRate";
import type { TimestampedRoiSample } from "@/types/health";

function generateSyntheticRppgSamples(params: {
  bpm: number;
  durationSec: number;
  fps?: number;
  amplitude?: number;
  noiseAmp?: number;
}): TimestampedRoiSample[] {
  const fps = params.fps ?? 30;
  const totalFrames = Math.floor(params.durationSec * fps);
  const freqHz = params.bpm / 60;
  const amp = params.amplitude ?? 1.8;
  const noiseAmp = params.noiseAmp ?? 0;

  const samples: TimestampedRoiSample[] = [];
  // Deterministic PRNG for repeatable synthetic noise
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296 - 0.5;
  };

  for (let i = 0; i < totalFrames; i++) {
    const tSec = i / fps;
    const pulse = Math.sin(2 * Math.PI * freqHz * tSec);
    // Physiological rPPG modulation is strongest in Green, weaker in Red/Blue
    const r = 160 + amp * 0.4 * pulse + noiseAmp * nextRand();
    const g = 125 + amp * 1.0 * pulse + noiseAmp * nextRand();
    const b = 105 + amp * 0.25 * pulse + noiseAmp * nextRand();

    const rgb = { r, g, b };
    samples.push({
      timestampMs: tSec * 1000,
      forehead: rgb,
      leftCheek: rgb,
      rightCheek: rgb,
      combined: rgb,
      luma: 0.2126 * r + 0.7152 * g + 0.0722 * b,
    });
  }

  return samples;
}

describe("Phase 3 — rPPG Signal Processing Pipeline", () => {
  it("accurately estimates 72 BPM from synthetic facial RGB pulse wave", () => {
    const samples = generateSyntheticRppgSamples({
      bpm: 72,
      durationSec: 20,
      amplitude: 2.0,
    });
    const result = estimateHeartRateFromRoiSamples(samples);
    expect(result.accepted).toBe(true);
    expect(result.bpm).not.toBeNull();
    expect(Math.abs(result.bpm! - 72)).toBeLessThanOrEqual(2.0);
    expect(result.sqi).toBeGreaterThanOrEqual(50);
  });

  it("accurately estimates 105 BPM from synthetic facial RGB pulse wave", () => {
    const samples = generateSyntheticRppgSamples({
      bpm: 105,
      durationSec: 20,
      amplitude: 2.0,
    });
    const result = estimateHeartRateFromRoiSamples(samples);
    expect(result.accepted).toBe(true);
    expect(result.bpm).not.toBeNull();
    expect(Math.abs(result.bpm! - 105)).toBeLessThanOrEqual(2.0);
  });

  it("rejects flat signals with zero pulsation", () => {
    const samples = generateSyntheticRppgSamples({
      bpm: 70,
      durationSec: 15,
      amplitude: 0,
      noiseAmp: 0,
    });
    const result = estimateHeartRateFromRoiSamples(samples);
    expect(result.accepted).toBe(false);
    expect(result.bpm).toBeNull();
  });

  it("rejects recordings that are too short", () => {
    const samples = generateSyntheticRppgSamples({
      bpm: 75,
      durationSec: 4,
      amplitude: 2.0,
    });
    const result = estimateHeartRateFromRoiSamples(samples, {
      minDurationSeconds: 10,
    });
    expect(result.accepted).toBe(false);
    expect(result.bpm).toBeNull();
  });

  it("rejects pure white-noise recordings without a physiological pulse", () => {
    const samples = generateSyntheticRppgSamples({
      bpm: 75,
      durationSec: 15,
      amplitude: 0,
      noiseAmp: 12.0,
    });
    const result = estimateHeartRateFromRoiSamples(samples, {
      minSqiThreshold: 35,
    });
    expect(result.accepted).toBe(false);
    expect(result.bpm).toBeNull();
  });
});

