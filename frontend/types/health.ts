export type HealthParameter =
  | "heart_rate"
  | "blood_pressure"
  | "blood_glucose"
  | "cholesterol";

export type ModelStatus =
  | "measured_estimate"
  | "experimental_prediction"
  | "research_simulation"
  | "unavailable";

export type ValidationStatus =
  | "validated_prototype"
  | "experimental"
  | "research_only"
  | "unavailable";

export type ScanStatus =
  | "idle"
  | "requesting_camera"
  | "aligning_face"
  | "scanning"
  | "completed"
  | "failed_quality"
  | "error";

export type QualityLevel = "good" | "fair" | "poor" | "unknown";

export interface NormalizedLandmark {
  x: number;
  y: number;
  z?: number;
}

export interface RoiBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RoiRegions {
  forehead: RoiBox;
  leftCheek: RoiBox;
  rightCheek: RoiBox;
}

export interface RgbSample {
  r: number;
  g: number;
  b: number;
}

export interface TimestampedRoiSample {
  timestampMs: number;
  forehead: RgbSample;
  leftCheek: RgbSample;
  rightCheek: RgbSample;
  combined: RgbSample;
  sixRegionRgb?: RgbSample;
  activeRoiCount?: number;
  luma: number;
}

export interface CvQualityAssessment {
  faceDetected: boolean;
  lightingQuality: QualityLevel;
  lightingReason: string;
  positionGuidance: string;
  movementQuality: QualityLevel;
  movementDelta: number;
  fps: number | null;
  roiStable: boolean;
}

export interface ParameterCardData {
  parameter: HealthParameter;
  title: string;
  subtitle: string;
  primaryValue: number | null;
  secondaryValue?: number | null;
  unit: string;
  predictionTarget: string;
  modelStatus: ModelStatus;
  validationStatus: ValidationStatus;
  modelVersion: string;
  signalQuality: number | null;
  computedMetrics?: { label: string; value: string }[];
  sparkline?: {
    data: { label: string; value: number }[];
    dataLabel: string;
    color: string;
  };
  experimentalHeadline?: {
    value: string;
    unit: string;
    caption: string;
  };
  confidenceNote: string;
  limitationNote: string;
  statusMessage: string;
}

export interface ScanTelemetry {
  sessionId?: string | null;
  lastUpdatedMs?: number | null;
  status: ScanStatus;
  progressPercent: number;
  elapsedSeconds: number;
  targetDurationSeconds: number;
  faceDetected: boolean;
  lightingQuality: QualityLevel;
  lightingReason?: string;
  positionGuidance?: string;
  movementQuality: QualityLevel;
  fps: number | null;
  signalQualityIndex: number | null;
  sampleCount: number;
  errorMessage?: string | null;
}
