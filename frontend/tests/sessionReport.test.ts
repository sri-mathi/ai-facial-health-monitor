import { describe, expect, it } from "vitest";
import { buildSessionReport } from "@/services/sessionService";
import type { ParameterCardData } from "@/types/health";

const SAMPLE_CARDS: ParameterCardData[] = [
  {
    parameter: "heart_rate",
    title: "Heart Rate",
    subtitle: "rPPG",
    primaryValue: 68.5,
    unit: "BPM",
    predictionTarget: "Resting Heart Rate",
    modelStatus: "measured_estimate",
    validationStatus: "validated_prototype",
    modelVersion: "0.3.0-rppg",
    signalQuality: 72,
    confidenceNote: "SQI 72%",
    limitationNote: "Research prototype",
    statusMessage: "Measured",
  },
  {
    parameter: "blood_pressure",
    title: "Blood Pressure",
    subtitle: "Experimental",
    primaryValue: null,
    secondaryValue: null,
    unit: "mmHg",
    predictionTarget: "SBP/DBP",
    modelStatus: "unavailable",
    validationStatus: "unavailable",
    modelVersion: "0.1.0-untrained",
    signalQuality: 72,
    confidenceNote: "Untrained",
    limitationNote: "No paired dataset",
    statusMessage: "Unavailable",
  },
  {
    parameter: "blood_glucose",
    title: "Blood Glucose",
    subtitle: "Research",
    primaryValue: null,
    unit: "%",
    predictionTarget: "HbA1c",
    modelStatus: "research_simulation",
    validationStatus: "research_only",
    modelVersion: "0.1.0-research",
    signalQuality: null,
    confidenceNote: "Research only",
    limitationNote: "RGB unsupported",
    statusMessage: "Research only",
  },
  {
    parameter: "cholesterol",
    title: "Cholesterol",
    subtitle: "Research",
    primaryValue: null,
    unit: "mg/dL",
    predictionTarget: "Total Cholesterol",
    modelStatus: "research_simulation",
    validationStatus: "research_only",
    modelVersion: "0.1.0-research",
    signalQuality: null,
    confidenceNote: "Research only",
    limitationNote: "Spectral hardware required",
    statusMessage: "Research only",
  },
];

describe("Phase 7 — Session Report & Integration", () => {
  it("builds a complete 4-parameter session report with disclaimer and model statuses", () => {
    const report = buildSessionReport({
      durationSeconds: 45,
      signalQuality: 72,
      cards: SAMPLE_CARDS,
    });

    expect(report.disclaimer).toContain("not a certified medical device");
    expect(report.durationSeconds).toBe(45);
    expect(report.signalQuality).toBe(72);
    expect(report.parameters).toHaveLength(4);
    expect(report.parameters[0].estimatedValue).toBe(68.5);
    expect(report.parameters[1].estimatedValue).toBeNull();
    expect(report.parameters[1].modelStatus).toBe("unavailable");
  });

  it("includes sessionId, algorithm outputs, and all research feature payloads when provided", () => {
    const report = buildSessionReport({
      sessionId: "sess-123",
      durationSeconds: 45,
      signalQuality: 68,
      cards: SAMPLE_CARDS,
      cholesterolCv: {
        eyeRoiDetected: true,
        yellowishCandidatePercent: 1.5,
        candidateRegionCount: 1,
        textureContrast: 14.2,
        meanLabB: 4.1,
        leftEyeLabB: 4.0,
        rightEyeLabB: 4.2,
        eyeAsymmetryDelta: 0.2,
        morphCleaned: true,
        lightingNormalized: true,
        candidatePoints: [{ x: 10, y: 10 }],
        imageQuality: "good",
      },
    });
    expect(report.sessionId).toBe("sess-123");
    expect(report.cholesterolOcularFeatures?.leftEyeLabB).toBe(4.0);
    expect("candidatePoints" in (report.cholesterolOcularFeatures ?? {})).toBe(false);
  });
});

