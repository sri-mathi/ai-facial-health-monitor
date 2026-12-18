import { describe, expect, it } from "vitest";
import {
  analyzeEyeRegionColorFeatures,
  evaluateCholesterolResearchModule,
} from "@/services/cholesterolResearch";

describe("Phase 6 & 8 — Cholesterol Eyelid CV & Spectroscopy Research", () => {
  it("analyzes eyelid HSV/Lab yellowish candidates without fabricating lipid concentrations", () => {
    const width = 40;
    const height = 40;
    const rgba = new Uint8ClampedArray(width * height * 4);
    // Fill with yellowish pixels (R=220, G=190, B=90)
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 220;
      rgba[i + 1] = 190;
      rgba[i + 2] = 90;
      rgba[i + 3] = 255;
    }

    const cvAnalysis = analyzeEyeRegionColorFeatures(
      rgba,
      width,
      height,
      {
        leftEye: { x: 2, y: 2, width: 10, height: 10 },
        rightEye: { x: 20, y: 2, width: 10, height: 10 },
      },
      "good"
    );

    expect(cvAnalysis.eyeRoiDetected).toBe(true);
    expect(cvAnalysis.yellowishCandidatePercent).toBeGreaterThan(50);
    expect(cvAnalysis.meanLabB).toBeGreaterThan(18);

    const total = evaluateCholesterolResearchModule(cvAnalysis, "total_cholesterol");
    const ldl = evaluateCholesterolResearchModule(cvAnalysis, "ldl_cholesterol");
    const hdl = evaluateCholesterolResearchModule(cvAnalysis, "hdl_cholesterol");

    expect(total.estimatedValue).toBeNull();
    expect(ldl.estimatedValue).toBeNull();
    expect(hdl.estimatedValue).toBeNull();
    expect(total.modelStatus).toBe("research_simulation");
  });
});
