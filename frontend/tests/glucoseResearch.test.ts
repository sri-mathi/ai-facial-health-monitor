import { describe, expect, it } from "vitest";
import {
  evaluateGlucoseResearchModule,
  extractGlucoseTemporalFeatures,
} from "@/services/glucoseResearch";
import type { TimestampedRoiSample } from "@/types/health";

function makeSamples(count = 60): TimestampedRoiSample[] {
  return Array.from({ length: count }, (_, i) => {
    const rgb = { r: 150, g: 120 + Math.sin(i * 0.2), b: 90 };
    return {
      timestampMs: i * 33.3,
      forehead: rgb,
      leftCheek: rgb,
      rightCheek: rgb,
      combined: rgb,
      luma: 124,
    };
  });
}

describe("Phase 5 & 8 — Glucose / HbA1c Optical Research Module", () => {
  it("extracts RGB means, G/R ratio, and perfusion index without fabricating mg/dL", () => {
    const samples = makeSamples(60);
    const features = extractGlucoseTemporalFeatures(samples, {
      pulseAmplitude: 1.2,
      pulseVariabilityMs: 24.5,
      signalQuality: 78,
    });
    expect(features).not.toBeNull();
    expect(features!.rMean).toBeCloseTo(150, 0);
    expect(features!.gRRatio).toBeCloseTo(0.8, 1);
    expect(features!.perfusionIndex).toBeGreaterThan(0);

    const res = evaluateGlucoseResearchModule(samples, "glucose_mg_dl");
    expect(res.estimatedValue).toBeNull();
    expect(res.modelStatus).toBe("research_simulation");
    expect(res.validationStatus).toBe("research_only");
    expect(res.hardwareRequirement).toContain("NIR / Raman");
  });

  it("keeps hba1c, diabetes_risk, and glucose_mg_dl targets separate", () => {
    const samples = makeSamples(60);
    const hba1c = evaluateGlucoseResearchModule(samples, "hba1c");
    const risk = evaluateGlucoseResearchModule(samples, "diabetes_risk");
    const conc = evaluateGlucoseResearchModule(samples, "glucose_mg_dl");

    expect(hba1c.unit).toBe("%");
    expect(risk.unit).toBe("Risk Class");
    expect(conc.unit).toBe("mg/dL");
  });
});
