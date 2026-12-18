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
  refSbp?: number | null;
  refDbp?: number | null;
  refHba1c?: number | null;
  refTotalChol?: number | null;
  refLdl?: number | null;
  refHdl?: number | null;
}

export function buildPairedResearchPayload(input: PairedResearchRecordInput) {
  if (!input.consentConfirmed) {
    throw new Error("Explicit participant consent is required.");
  }
  if (!input.participantCode.trim()) {
    throw new Error("Pseudonymous participant code is required.");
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

