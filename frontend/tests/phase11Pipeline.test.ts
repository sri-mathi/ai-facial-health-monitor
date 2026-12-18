import { describe, expect, it } from "vitest";
import { extractIcaSignal } from "@/services/ica";
import { estimateHeartRateFromRoiSamples } from "@/services/heartRate";
import type { RgbSample, TimestampedRoiSample } from "@/types/health";

function makeSamples(bpm: number, durationSec: number): TimestampedRoiSample[] {
  const fps = 30;
  const total = fps * durationSec;
  const freq = bpm / 60;
  return Array.from({ length: total }, (_, i) => {
    const t = i / fps;
    const pulse = Math.sin(2 * Math.PI * freq * t);
    const rgb = {
      r: 150 + 0.5 * pulse,
      g: 120 + 2.0 * pulse,
      b: 95 + 0.25 * pulse,
    };
    return {
      timestampMs: t * 1000,
      forehead: rgb,
      leftCheek: rgb,
      rightCheek: rgb,
      combined: rgb,
      luma: 125,
    };
  });
}

describe("Phase 11 — FastICA rPPG & Honest IBI-FFT Disagreement", () => {
  it("extracts 3 FastICA components and reports spectralSnr", () => {
    const rgbSeries: RgbSample[] = makeSamples(72, 15).map((s) => s.combined);
    const ica = extractIcaSignal(rgbSeries, 30);
    expect(ica.components).toHaveLength(3);
    expect(ica.signal).toHaveLength(rgbSeries.length);
    expect(ica.spectralSnr).toBeGreaterThan(0.1);
  });

  it("reports icaBpm, ibiAgreementDeltaBpm, and peakReliability", () => {
    const samples = makeSamples(70, 20);
    const res = estimateHeartRateFromRoiSamples(samples);
    expect(res.accepted).toBe(true);
    expect(res.ibiAgreementDeltaBpm).not.toBeNull();
    expect(res.peakReliability).toBe("reliable");
    expect(res.icaSpectralSnr).not.toBeNull();
    expect(["Low", "Moderate", "Good"]).toContain(res.sqiLabel);
    expect(res.posDeltaBpm).not.toBeNull();
    expect(res.chromDeltaBpm).not.toBeNull();
  });
});

