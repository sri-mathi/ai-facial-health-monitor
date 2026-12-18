import { describe, expect, it } from "vitest";
import {
  buildPairedResearchPayload,
  savePairedResearchSample,
  validatePairedCollectionQuality,
  type PairedResearchRecordInput,
} from "../services/pairedCollectionService";

function validInput(
  overrides: Partial<PairedResearchRecordInput> = {}
): PairedResearchRecordInput {
  return {
    participantCode: "P-TEST-001",
    consentConfirmed: true,
    lightingQuality: "Good",
    signalQuality: 72,
    rppgBpm: 71.5,
    bpFeatures: null,
    glucoseFeatures: {
      rMean: 130,
      gMean: 105,
      bMean: 85,
      gRRatio: 0.81,
      bGRatio: 0.81,
      pulseAmplitude: 0.25,
      pulseVariabilityMs: 32,
      signalQuality: 72,
      perfusionIndex: 3.2,
      activeRoiCount: 6,
      windowCount: 9,
      temporalStabilityStd: 0.01,
      participantCount: 1,
      sampleCount: 450,
    },
    cholesterolCv: null,
    webcamFps: 28,
    durationSec: 45,
    faceLocked: true,
    roiVisible: true,
    cameraDistanceCm: 50,
    refSbp: 118,
    refDbp: 76,
    captureTimestampIso: "2026-12-18T10:00:00.000Z",
    referenceTimestampIso: "2026-12-18T10:05:00.000Z",
    ...overrides,
  };
}

describe("Phase 15 paired research collection validation", () => {
  it("accepts a complete, consented, high-quality paired record without raw video", () => {
    const quality = validatePairedCollectionQuality(validInput());
    expect(quality.suitable).toBe(true);
    const payload = buildPairedResearchPayload(validInput());
    expect(payload.device_metadata.raw_video_stored).toBe(false);
    expect(payload.participant_code).toBe("P-TEST-001");
  });

  it("rejects missing participant consent or missing participant code", () => {
    expect(() =>
      buildPairedResearchPayload(validInput({ consentConfirmed: false }))
    ).toThrow(/consent/i);
    expect(() =>
      buildPairedResearchPayload(validInput({ participantCode: "   " }))
    ).toThrow(/participant code/i);
  });

  it("rejects poor-quality, short-duration, low-FPS, or missing-reference recordings", () => {
    const lowQuality = validatePairedCollectionQuality(
      validInput({
        faceLocked: false,
        webcamFps: 4,
        durationSec: 8,
        signalQuality: 18,
        refSbp: null,
        refDbp: null,
      })
    );
    expect(lowQuality.suitable).toBe(false);
    expect(lowQuality.reasons.length).toBeGreaterThanOrEqual(4);
    expect(() =>
      buildPairedResearchPayload(validInput({ signalQuality: 15 }))
    ).toThrow(/quality checklist/i);
  });

  it("rejects out-of-range physiological reference values and stale timestamps", () => {
    const bad = validatePairedCollectionQuality(
      validInput({
        refSbp: 450,
        referenceTimestampIso: "2026-12-18T12:00:00.000Z",
      })
    );
    expect(bad.suitable).toBe(false);
    expect(bad.reasons.some((r) => r.includes("Reference"))).toBe(true);
    expect(bad.reasons.some((r) => r.includes("Timestamp"))).toBe(true);
  });

  it("fails safely for unauthorized/unconfigured Supabase submission without throwing", async () => {
    const res = await savePairedResearchSample(validInput());
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
  });
});
