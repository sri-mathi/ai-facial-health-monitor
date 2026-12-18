import { createClient } from "@/lib/supabase/client";
import type { BpMorphologyFeatures } from "@/services/bloodPressure";
import type { GlucoseTemporalFeatures } from "@/services/glucoseResearch";
import type { EyeRegionColorAnalysis } from "@/services/cholesterolResearch";

export interface PairedResearchRecordInput {
  participantCode: string;
  consentConfirmed: boolean;
  lightingQuality: string;
  signalQuality: number | null;
  rppgBpm: number | null;
  bpFeatures: BpMorphologyFeatures | null;
  glucoseFeatures: GlucoseTemporalFeatures | null;
  cholesterolCv: EyeRegionColorAnalysis | null;
  webcamFps?: number | null;
  durationSec?: number | null;
  faceLocked?: boolean;
  roiVisible?: boolean;
  cameraDistanceCm?: number | null;
  refHr?: number | null;
  refSbp?: number | null;
  refDbp?: number | null;
  refHba1c?: number | null;
  refTotalChol?: number | null;
  refLdl?: number | null;
  refHdl?: number | null;
  referenceTimestampIso?: string | null;
  captureTimestampIso?: string | null;
}

export interface QualityCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface PairedQualityValidationResult {
  suitable: boolean;
  checks: QualityCheckItem[];
  reasons: string[];
}

export function validatePairedCollectionQuality(
  input: PairedResearchRecordInput
): PairedQualityValidationResult {
  const fps = input.webcamFps ?? 0;
  const duration = input.durationSec ?? 0;
  const sqi = input.signalQuality ?? 0;
  const rois = input.glucoseFeatures?.activeRoiCount ?? 0;
  const hasRef =
    input.refHr != null ||
    (input.refSbp != null && input.refDbp != null) ||
    input.refHba1c != null ||
    input.refTotalChol != null;

  let timestampOk = true;
  let timestampDetail = "Synchronized session timestamp";
  if (input.captureTimestampIso && input.referenceTimestampIso) {
    const dtMin =
      Math.abs(
        Date.parse(input.referenceTimestampIso) -
          Date.parse(input.captureTimestampIso)
      ) / 60000;
    timestampOk = Number.isFinite(dtMin) && dtMin <= 15;
    timestampDetail = timestampOk
      ? `Delta ${dtMin.toFixed(1)} min (<= 15 min)`
      : `Timestamp gap ${dtMin.toFixed(1)} min (> 15 min limit)`;
  }

  const refBoundsOk =
    (input.refSbp == null || (input.refSbp >= 60 && input.refSbp <= 260)) &&
    (input.refDbp == null || (input.refDbp >= 35 && input.refDbp <= 160)) &&
    (input.refHr == null || (input.refHr >= 30 && input.refHr <= 220)) &&
    (input.refHba1c == null || (input.refHba1c >= 3 && input.refHba1c <= 20));

  const checks: QualityCheckItem[] = [
    {
      id: "consent",
      label: "Explicit participant consent",
      passed: input.consentConfirmed && input.participantCode.trim().length > 0,
      detail: input.consentConfirmed ? "Confirmed" : "Consent checkbox required",
    },
    {
      id: "face_lock",
      label: "Face detection confidence",
      passed: Boolean(input.faceLocked),
      detail: input.faceLocked ? "Face locked" : "Face not stably detected",
    },
    {
      id: "roi",
      label: "ROI visibility",
      passed: Boolean(input.roiVisible) || rois >= 3,
      detail: `${rois}/6 optical ROIs active`,
    },
    {
      id: "lighting",
      label: "Lighting stability",
      passed: input.lightingQuality === "Good" || input.lightingQuality === "Moderate",
      detail: input.lightingQuality || "Unknown",
    },
    {
      id: "fps",
      label: "Webcam FPS (>= 10 FPS)",
      passed: fps >= 10,
      detail: `${fps} FPS`,
    },
    {
      id: "duration",
      label: "Recording duration (>= 20s)",
      passed: duration >= 20,
      detail: `${duration}s`,
    },
    {
      id: "sqi",
      label: "Signal quality (SQI >= 35%)",
      passed: sqi >= 35,
      detail: `${sqi}%`,
    },
    {
      id: "reference",
      label: "Reference measurement & bounds",
      passed: hasRef && refBoundsOk,
      detail: !hasRef
        ? "Provide at least one reference (HR, cuff SBP+DBP, HbA1c, or Total Chol)"
        : refBoundsOk
          ? "Reference values within physiological range"
          : "Reference value outside valid physiological range",
    },
    {
      id: "timestamp",
      label: "Timestamp consistency",
      passed: timestampOk,
      detail: timestampDetail,
    },
  ];

  const reasons = checks.filter((c) => !c.passed).map((c) => `${c.label}: ${c.detail}`);
  return { suitable: reasons.length === 0, checks, reasons };
}

export function buildPairedResearchPayload(input: PairedResearchRecordInput) {
  if (!input.consentConfirmed) {
    throw new Error("Explicit participant consent is required.");
  }
  if (!input.participantCode.trim()) {
    throw new Error("Pseudonymous participant code is required.");
  }
  const hasTelemetry =
    input.webcamFps !== undefined ||
    input.durationSec !== undefined ||
    input.faceLocked !== undefined;
  if (hasTelemetry) {
    const quality = validatePairedCollectionQuality(input);
    if (!quality.suitable) {
      throw new Error(`Recording failed quality checklist: ${quality.reasons[0]}`);
    }
  }

  return {
    participant_code: input.participantCode.trim(),
    consent_confirmed: true,
    lighting_quality: input.lightingQuality,
    signal_quality: input.signalQuality,
    rppg_bpm: input.rppgBpm,
    extracted_features: {
      bp_morphology: input.bpFeatures,
      glucose_optical: input.glucoseFeatures,
      eyelid_cv: input.cholesterolCv,
    },
    device_metadata: {
      user_agent:
        typeof navigator !== "undefined" ? navigator.userAgent : "node",
      captured_at: new Date().toISOString(),
      webcam_fps: input.webcamFps ?? null,
      camera_distance_cm: input.cameraDistanceCm ?? null,
      ref_hr_bpm: input.refHr ?? null,
      raw_video_stored: false,
    },
    ref_sbp: input.refSbp ?? null,
    ref_dbp: input.refDbp ?? null,
    ref_hba1c: input.refHba1c ?? null,
    ref_total_chol: input.refTotalChol ?? null,
    ref_ldl: input.refLdl ?? null,
    ref_hdl: input.refHdl ?? null,
  };
}

export async function savePairedResearchSample(
  input: PairedResearchRecordInput
): Promise<{ ok: boolean; error?: string }> {
  const quality = validatePairedCollectionQuality(input);
  if (!quality.suitable) {
    return {
      ok: false,
      error: `Recording failed quality checklist: ${quality.reasons[0]}`,
    };
  }
  let payload;
  try {
    payload = buildPairedResearchPayload(input);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid input.",
    };
  }

  const supabase = createClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false,
      error: "Please sign in on /login to save paired research records.",
    };
  }

  const { error } = await supabase.from("paired_research_samples").insert({
    user_id: user.id,
    ...payload,
  });

  if (error) {
    return {
      ok: false,
      error: "Could not save paired record. Ensure migration 0002 is applied.",
    };
  }

  return { ok: true };
}

