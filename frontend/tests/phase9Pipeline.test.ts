import { describe, expect, it } from "vitest";
import {
  CHIN_LANDMARKS,
  FOREHEAD_LANDMARKS,
  LEFT_CHEEK_LANDMARKS,
  NOSE_BRIDGE_LANDMARKS,
  PERIORAL_LANDMARKS,
  RIGHT_CHEEK_LANDMARKS,
  extractSixRegionBoxes,
} from "@/services/roiExtraction";
import { analyzeEyeRegionColorFeatures } from "@/services/cholesterolResearch";
import { buildPairedResearchPayload } from "@/services/pairedCollectionService";
import type { NormalizedLandmark } from "@/types/health";

function makeFullMockLandmarks(): NormalizedLandmark[] {
  const lms: NormalizedLandmark[] = Array.from({ length: 468 }, () => ({
    x: 0.5,
    y: 0.5,
  }));
  const clusters = [
    { indices: FOREHEAD_LANDMARKS, x: 0.4, y: 0.15 },
    { indices: LEFT_CHEEK_LANDMARKS, x: 0.25, y: 0.5 },
    { indices: RIGHT_CHEEK_LANDMARKS, x: 0.65, y: 0.5 },
    { indices: NOSE_BRIDGE_LANDMARKS, x: 0.46, y: 0.35 },
    { indices: CHIN_LANDMARKS, x: 0.42, y: 0.78 },
    { indices: PERIORAL_LANDMARKS, x: 0.44, y: 0.65 },
  ];
  for (const c of clusters) {
    c.indices.forEach((idx, i) => {
      lms[idx] = {
        x: c.x + (i % 3) * 0.04,
        y: c.y + Math.floor(i / 3) * 0.04,
      };
    });
  }
  return lms;
}

describe("Phase 9 — Live 6-ROI, Eyelid Candidates & Paired Collection", () => {
  it("extracts all 6 facial ROI boxes from MediaPipe landmarks", () => {
    const lms = makeFullMockLandmarks();
    const boxes = extractSixRegionBoxes(lms, 640, 480);
    expect(boxes).toHaveLength(6);
  });

  it("segments yellowish candidate regions and computes texture contrast", () => {
    const width = 40;
    const height = 40;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 225;
      rgba[i + 1] = 195;
      rgba[i + 2] = 85;
      rgba[i + 3] = 255;
    }
    const res = analyzeEyeRegionColorFeatures(
      rgba,
      width,
      height,
      {
        leftEye: { x: 2, y: 2, width: 8, height: 8 },
        rightEye: { x: 20, y: 2, width: 8, height: 8 },
      },
      "good"
    );
    expect(res.eyeRoiDetected).toBe(true);
    expect(res.candidateRegionCount).toBe(2);
    expect(res.textureContrast).toBeGreaterThanOrEqual(0);
  });

  it("enforces explicit consent and pseudonymous ID for paired data collection", () => {
    expect(() =>
      buildPairedResearchPayload({
        participantCode: "P-001",
        consentConfirmed: false,
        lightingQuality: "good",
        signalQuality: 65,
        rppgBpm: 72,
        bpFeatures: null,
        glucoseFeatures: null,
        cholesterolCv: null,
      })
    ).toThrow("Explicit participant consent is required.");

    const valid = buildPairedResearchPayload({
      participantCode: "P-001",
      consentConfirmed: true,
      lightingQuality: "good",
      signalQuality: 65,
      rppgBpm: 72,
      bpFeatures: null,
      glucoseFeatures: null,
      cholesterolCv: null,
      refSbp: 118,
      refDbp: 76,
    });
    expect(valid.participant_code).toBe("P-001");
    expect(valid.device_metadata.raw_video_stored).toBe(false);
    expect(valid.ref_sbp).toBe(118);
  });
});

