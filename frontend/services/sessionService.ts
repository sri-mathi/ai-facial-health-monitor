import { createClient } from "@/lib/supabase/client";
import type { ParameterCardData } from "@/types/health";
import type { RppgAnalysisResult } from "@/services/heartRate";
import type { BpMorphologyFeatures } from "@/services/bloodPressure";
import type { GlucoseTemporalFeatures } from "@/services/glucoseResearch";
import type { EyeRegionColorAnalysis } from "@/services/cholesterolResearch";

export interface SessionReportPayload {
  sessionId: string | null;
  generatedAt: string;
  disclaimer: string;
  durationSeconds: number;
  signalQuality: number | null;
  heartRateAlgorithms?: {
    consensusBpm: number | null;
    posBpm: number | null;
    chromBpm: number | null;
    icaBpm: number | null;
    icaDisagreement: boolean;
    ibiBpm: number | null;
    sqiLabel: string;
  } | null;
  bloodPressureFeatures?: BpMorphologyFeatures | null;
  glucoseOpticalFeatures?: GlucoseTemporalFeatures | null;
  cholesterolOcularFeatures?: Omit<EyeRegionColorAnalysis, "candidatePoints"> | null;
  parameters: {
    parameter: string;
    title: string;
    estimatedValue: number | null;
    secondaryValue: number | null;
    unit: string;
    predictionTarget: string;
    modelStatus: string;
    validationStatus: string;
    modelVersion: string;
    limitationNote: string;
  }[];
}

export function buildSessionReport(params: {
  sessionId?: string | null;
  durationSeconds: number;
  signalQuality: number | null;
  cards: ParameterCardData[];
  rppgResult?: RppgAnalysisResult | null;
  bpFeatures?: BpMorphologyFeatures | null;
  glucoseFeatures?: GlucoseTemporalFeatures | null;
  cholesterolCv?: EyeRegionColorAnalysis | null;
}): SessionReportPayload {
  const cleanEye = params.cholesterolCv
    ? (({ candidatePoints: _pts, ...rest }) => rest)(params.cholesterolCv)
    : null;

  return {
    sessionId: params.sessionId ?? null,
    generatedAt: new Date().toISOString(),
    disclaimer:
      "AI Facial Health Monitor is an experimental research prototype, not a certified medical device. Do not use for diagnosis or clinical decisions.",
    durationSeconds: params.durationSeconds,
    signalQuality: params.signalQuality,
    heartRateAlgorithms: params.rppgResult
      ? {
          consensusBpm: params.rppgResult.bpm,
          posBpm: params.rppgResult.posBpm,
          chromBpm: params.rppgResult.chromBpm,
          icaBpm: params.rppgResult.icaBpm,
          icaDisagreement: params.rppgResult.icaDisagreement,
          ibiBpm: params.rppgResult.ibiBpm,
          sqiLabel: params.rppgResult.sqiLabel,
        }
      : null,
    bloodPressureFeatures: params.bpFeatures ?? null,
    glucoseOpticalFeatures: params.glucoseFeatures ?? null,
    cholesterolOcularFeatures: cleanEye,
    parameters: params.cards.map((c) => ({
      parameter: c.parameter,
      title: c.title,
      estimatedValue: c.primaryValue,
      secondaryValue: c.secondaryValue ?? null,
      unit: c.unit,
      predictionTarget: c.predictionTarget,
      modelStatus: c.modelStatus,
      validationStatus: c.validationStatus,
      modelVersion: c.modelVersion,
      limitationNote: c.limitationNote,
    })),
  };
}

export async function saveMeasurementSessionToSupabase(params: {
  durationSeconds: number;
  signalQuality: number | null;
  sessionStatus: "completed" | "failed_quality";
  cards: ParameterCardData[];
}): Promise<{ ok: boolean; sessionId?: string; error?: string }> {
  const supabase = createClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Supabase is not configured. Check NEXT_PUBLIC_SUPABASE_* env vars.",
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      error: "Please sign in on the Login page to save your session history.",
    };
  }

  const nowIso = new Date().toISOString();
  const startedAt = new Date(
    Date.now() - params.durationSeconds * 1000
  ).toISOString();

  const { data: sessionRow, error: sessionErr } = await supabase
    .from("measurement_sessions")
    .insert({
      user_id: user.id,
      started_at: startedAt,
      completed_at: nowIso,
      session_status: params.sessionStatus,
      signal_quality: params.signalQuality,
      device_metadata: {
        processing: "in_browser_rppg",
        raw_video_stored: false,
      },
    })
    .select("id")
    .single();

  if (sessionErr || !sessionRow) {
    return {
      ok: false,
      error: "Could not save measurement session. Please try again.",
    };
  }

  const measurementRows = params.cards.map((c) => ({
    session_id: sessionRow.id,
    user_id: user.id,
    parameter: c.parameter,
    estimated_value: c.primaryValue,
    secondary_value: c.secondaryValue ?? null,
    unit: c.unit,
    prediction_target: c.predictionTarget,
    model_status: c.modelStatus,
    confidence: c.signalQuality !== null ? c.signalQuality / 100 : null,
    signal_quality: c.signalQuality,
    model_version: c.modelVersion,
  }));

  const { error: measErr } = await supabase
    .from("measurements")
    .insert(measurementRows);

  if (measErr) {
    return {
      ok: false,
      error: "Session created, but saving individual parameter rows failed.",
    };
  }

  return { ok: true, sessionId: sessionRow.id };
}

