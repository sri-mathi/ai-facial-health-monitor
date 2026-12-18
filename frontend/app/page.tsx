import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Cpu,
  Droplets,
  FlaskConical,
  Gauge,
  HeartPulse,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const modules = [
  {
    title: "Heart Rate (rPPG)",
    status: "Primary Feature",
    badge: "measured" as const,
    icon: HeartPulse,
    desc: "Browser-local MediaPipe Face Landmarker + forehead/cheek ROI extraction with POS & CHROM algorithms, bandpass filtering (0.7–3.5 Hz), FFT, and SQI.",
  },
  {
    title: "Blood Pressure",
    status: "Experimental rPPG + ML",
    badge: "experimental" as const,
    icon: Gauge,
    desc: "Investigates pulse waveform morphology, amplitude, and AC/DC ratios for SBP/DBP regression. Disabled until trained on paired reference datasets.",
  },
  {
    title: "Blood Glucose",
    status: "Research Only",
    badge: "research" as const,
    icon: Droplets,
    desc: "Explores facial temporal signals, HbA1c, and diabetes-risk classification. Clearly distinguishes NIR/Raman hardware needs from ordinary RGB webcams.",
  },
  {
    title: "Cholesterol",
    status: "Research Only",
    badge: "research" as const,
    icon: FlaskConical,
    desc: "Investigates NIR, Raman, and diffuse reflectance spectroscopy for Total, LDL, and HDL cholesterol. Marked research-only without spectral hardware.",
  },
];

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/75 to-[#060c1d]/90 p-8 sm:p-12 lg:p-16 glow-cyan">
        <div className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Browser-First rPPG & Optical Biomarker Research Prototype
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.08]">
            AI Facial Health{" "}
            <span className="bg-gradient-to-r from-cyan-300 to-blue-500 bg-clip-text text-transparent">
              Monitor
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
            An experimental computer-vision and signal-processing platform
            exploring remote photoplethysmography (rPPG) heart-rate estimation
            alongside transparent research modules for blood pressure, blood
            glucose, and cholesterol.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/25 hover:from-cyan-400 hover:to-blue-500 transition-all"
            >
              Open Research Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/methodology"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3 text-sm font-medium text-slate-200 hover:border-cyan-500/40 hover:text-white transition-colors"
            >
              Scientific Methodology
            </Link>
          </div>
        </div>
      </section>

      {/* Four Parameter Architecture */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white">
              Four Simultaneous Parameter Modules
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Every card explicitly distinguishes measured estimates,
              experimental predictions, and research-only modules.
            </p>
          </div>
          <Badge variant="unavailable" className="self-start sm:self-auto">
            <Cpu className="h-3 w-3" />
            Zero Fabricated Readings
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Card key={mod.title} className="border-slate-800/80">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-base text-white">
                      {mod.title}
                    </CardTitle>
                  </div>
                  <Badge variant={mod.badge}>{mod.status}</Badge>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {mod.desc}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Privacy & Safety Highlights */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="border-slate-800/80">
          <CardContent className="pt-6 space-y-2">
            <ShieldCheck className="h-6 w-6 text-cyan-400" />
            <h3 className="font-semibold text-white">Local-First Processing</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Webcam frames are processed in-browser via MediaPipe & HTML Canvas.
              No raw facial video is uploaded or stored by default.
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-800/80">
          <CardContent className="pt-6 space-y-2">
            <Lock className="h-6 w-6 text-blue-400" />
            <h3 className="font-semibold text-white">Row-Level Security</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Supabase PostgreSQL policies restrict session history, consents,
              and measurements strictly to the authenticated user.
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-800/80">
          <CardContent className="pt-6 space-y-2">
            <Activity className="h-6 w-6 text-emerald-400" />
            <h3 className="font-semibold text-white">Scientific Honesty</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Model confidence is never presented as clinical accuracy.
              Unvalidated models remain clearly marked unavailable.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
