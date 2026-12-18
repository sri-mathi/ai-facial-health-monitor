import { CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const MODULE_STATUSES = [
  {
    module: "Heart Rate",
    status: "Experimental rPPG estimation implemented",
    badge: "measured" as const,
  },
  {
    module: "Blood Pressure",
    status: "Morphology extraction implemented; prediction unavailable",
    badge: "unavailable" as const,
  },
  {
    module: "Blood Glucose",
    status: "Optical feature extraction implemented; prediction unavailable",
    badge: "research" as const,
  },
  {
    module: "Cholesterol",
    status: "Ocular colorimetric analysis implemented; lipid prediction unavailable",
    badge: "research" as const,
  },
];

const MILESTONES = [
  { step: "1. Dataset acquisition", state: "Offline PPG/NIR acquired; facial BP/HbA1c EULA-gated", done: false },
  { step: "2. Dataset preprocessing and subject-wise splitting", state: "Implemented (GroupShuffleSplit / GroupKFold)", done: true },
  { step: "3. Feature engineering", state: "Implemented (rPPG, PMI/HRV, 6-ROI, Eyelid HSV/Lab)", done: true },
  { step: "4. Model training", state: "Implemented for offline PPG/NIR benchmarks", done: true },
  { step: "5. Cross-validation", state: "Implemented (subject-wise GroupKFold)", done: true },
  { step: "6. Independent test evaluation", state: "Implemented (MAE, RMSE, R², Bland–Altman)", done: true },
  { step: "7. Clinical reference-device comparison", state: "Pending paired clinical cohort", done: false },
  { step: "8. Model deployment", state: "Heart Rate live; BP/Glucose/Lipid models pending validation", done: false },
];

export function ResearchValidationSection() {
  return (
    <section className="space-y-4 pt-2">
      <div>
        <h2 className="text-lg font-semibold text-white">
          Research Validation Status & Roadmap
        </h2>
        <p className="text-xs text-slate-400">
          Transparent module implementation status and clinical validation
          milestones (no fabricated completion percentages).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-6 border-slate-800/90">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-white">
              Module Implementation Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-800/70 text-xs">
              {MODULE_STATUSES.map((row) => (
                <div
                  key={row.module}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5"
                >
                  <span className="font-medium text-white">{row.module}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-300">{row.status}</span>
                    <Badge variant={row.badge} className="shrink-0">
                      {row.badge === "measured"
                        ? "Live"
                        : row.badge === "unavailable"
                        ? "Unavailable"
                        : "Research"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6 border-slate-800/90">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-white">
              Research Validation Milestones
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-xs">
              {MILESTONES.map((m) => (
                <div
                  key={m.step}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/60 bg-slate-950/40 px-3 py-1.5"
                >
                  <span className="flex items-center gap-2 text-slate-200">
                    {m.done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    )}
                    {m.step}
                  </span>
                  <span className="text-[11px] text-slate-400 text-right">
                    {m.state}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs text-amber-200/90">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
        <span>
          Video processing runs locally in your browser; no raw webcam video is
          uploaded. Session summaries are saved only with explicit user consent.
          This prototype is not a certified medical device and must not be used
          for diagnosis or treatment decisions.
        </span>
      </div>
    </section>
  );
}

