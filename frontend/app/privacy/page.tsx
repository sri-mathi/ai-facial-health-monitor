import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="space-y-2">
        <Badge variant="measured">Privacy-First Architecture</Badge>
        <h1 className="text-3xl font-bold text-white">Privacy & Consent</h1>
        <p className="text-sm text-slate-400">
          How webcam data, facial landmarks, and session records are handled.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Local Browser Processing</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-slate-300 space-y-3">
          <p>
            All facial landmark detection and rPPG signal extraction run locally
            inside your browser. No raw webcam video or facial recognition
            identity embeddings are uploaded or stored.
          </p>
          <p>
            If you choose to sign in and save a session, only anonymized
            measurement summaries, signal-quality metrics, and explicit consent
            flags are stored in Supabase under Row Level Security (RLS). You can
            delete your saved session history at any time.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

