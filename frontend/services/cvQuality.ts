import type {
  CvQualityAssessment,
  NormalizedLandmark,
  QualityLevel,
} from "@/types/health";

const ANCHOR_LANDMARKS = [1, 10, 234, 454] as const;

export function assessLightingQuality(luma: number): {
  quality: QualityLevel;
  reason: string;
} {
  if (Number.isNaN(luma) || luma <= 0) {
    return { quality: "poor", reason: "No usable facial illumination detected" };
  }
  if (luma < 45) {
    return { quality: "poor", reason: "Too dark — increase front lighting" };
  }
  if (luma > 225) {
    return { quality: "poor", reason: "Overexposed — reduce direct glare" };
  }
  if (luma < 75 || luma > 195) {
    return {
      quality: "fair",
      reason: "Acceptable lighting; even front light recommended",
    };
  }
  return { quality: "good", reason: "Balanced illumination" };
}

export function computeLandmarkDisplacement(
  prev: NormalizedLandmark[] | null,
  curr: NormalizedLandmark[] | null
): number {
  if (!prev || !curr || prev.length === 0 || curr.length === 0) {
    return 0;
  }

  let totalDist = 0;
  let count = 0;

  for (const idx of ANCHOR_LANDMARKS) {
    const a = prev[idx];
    const b = curr[idx];
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    totalDist += Math.hypot(dx, dy);
    count++;
  }

  return count > 0 ? totalDist / count : 0;
}

export function assessMovementQuality(displacement: number): {
  quality: QualityLevel;
  roiStable: boolean;
} {
  if (displacement <= 0.004) {
    return { quality: "good", roiStable: true };
  }
  if (displacement <= 0.012) {
    return { quality: "fair", roiStable: true };
  }
  return { quality: "poor", roiStable: false };
}

export function assessHeadPositionGuidance(
  landmarks: NormalizedLandmark[] | null,
  movementQuality: QualityLevel
): string {
  if (!landmarks || landmarks.length < 455) {
    return "No face detected — center your face inside the oval";
  }
  const nose = landmarks[1];
  const leftEdge = landmarks[234];
  const rightEdge = landmarks[454];
  if (!nose || !leftEdge || !rightEdge) {
    return "Center your face inside the oval";
  }
  const faceWidth = Math.abs(rightEdge.x - leftEdge.x);
  if (faceWidth < 0.22) {
    return "Move slightly closer to the camera";
  }
  if (faceWidth > 0.58) {
    return "Move slightly back from the camera";
  }
  if (nose.x < 0.32 || nose.x > 0.68 || nose.y < 0.25 || nose.y > 0.72) {
    return "Center your face inside the oval";
  }
  if (movementQuality === "poor") {
    return "Hold your head still — motion detected";
  }
  return "Good position — hold still & breathe normally";
}

export function assessCvFrameQuality(params: {
  faceDetected: boolean;
  luma: number;
  displacement: number;
  fps: number | null;
  landmarks?: NormalizedLandmark[] | null;
}): CvQualityAssessment {
  if (!params.faceDetected) {
    return {
      faceDetected: false,
      lightingQuality: "unknown",
      lightingReason: "Face not detected — center your face in the frame",
      positionGuidance: "No face detected — center your face inside the oval",
      movementQuality: "unknown",
      movementDelta: 0,
      fps: params.fps,
      roiStable: false,
    };
  }

  const lighting = assessLightingQuality(params.luma);
  const movement = assessMovementQuality(params.displacement);
  const positionGuidance = assessHeadPositionGuidance(
    params.landmarks ?? null,
    movement.quality
  );

  return {
    faceDetected: true,
    lightingQuality: lighting.quality,
    lightingReason: lighting.reason,
    positionGuidance,
    movementQuality: movement.quality,
    movementDelta: params.displacement,
    fps: params.fps,
    roiStable: movement.roiStable,
  };
}

