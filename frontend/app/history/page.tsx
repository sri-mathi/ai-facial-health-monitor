"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface MeasurementRow {
  id: string;
  parameter: string;
  estimated_value: number | null;
  secondary_value: number | null;
  unit: string;
  model_status: string;
  model_version: string;
}

interface SessionRow {
  id: string;
  started_at: string;
  session_status: string;
  signal_quality: number | null;
  measurements: MeasurementRow[];
}

export default function HistoryPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  useEffect(() => {
    const loadHistory = async () => {
      const supabase = createClient();
      if (!supabase) {
        setLoading(false);
        return;
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }
      setSignedIn(true);

      const { data } = await supabase
        .from("measurement_sessions")
        .select(
          "id, started_at, session_status, signal_quality, measurements(id, parameter, estimated_value, secondary_value, unit, model_status, model_version)"
        )
        .order("started_at", { ascending: false });

      if (data) {
        setSessions(data as SessionRow[]);
      }
      setLoading(false);
    };
    loadHistory();
  }, []);

  const handleDelete = async (sessionId: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from("measurement_sessions")
      .delete()
      .eq("id", sessionId);

    if (!error) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Measurement History</h1>
          <p className="text-sm text-slate-400">
            Saved rPPG sessions and parameter records protected by Supabase RLS.
          </p>
        </div>
        <Badge variant={sessions.length > 0 ? "measured" : "unavailable"}>
          {sessions.length} Sessions
        </Badge>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading session history...</p>
      ) : !signedIn ? (
        <Card>
          <CardHeader>
            <CardTitle>Sign In to View Saved History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-400">
            <p>
              Session history is protected by Supabase Row Level Security. Sign
              in to view or delete your saved sessions.
            </p>
            <Link
              href="/login"
              className="inline-flex rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              Sign In
            </Link>
          </CardContent>
        </Card>
      ) : sessions.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No Saved Sessions Yet</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-400">
            <p>
              Complete a facial scan on the dashboard and click{" "}
              <strong>Save Session</strong> to record your results.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex rounded-xl bg-cyan-500/15 border border-cyan-500/35 px-4 py-2 text-xs font-medium text-cyan-300"
            >
              Go to Dashboard
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {sessions.map((s) => (
            <Card key={s.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-sm text-white">
                    {new Date(s.started_at).toLocaleString()}
                  </CardTitle>
                  <p className="text-xs text-slate-400">
                    Status: {s.session_status} • SQI:{" "}
                    {s.signal_quality !== null ? `${s.signal_quality}%` : "N/A"}
                  </p>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDelete(s.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {s.measurements.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1"
                    >
                      <div className="font-medium text-slate-300 capitalize">
                        {m.parameter.replace("_", " ")}
                      </div>
                      <div className="font-mono text-base font-semibold text-white">
                        {m.estimated_value !== null
                          ? `${m.estimated_value}${
                              m.secondary_value !== null
                                ? ` / ${m.secondary_value}`
                                : ""
                            } ${m.unit}`
                          : `-- (${m.model_status.replace("_", " ")})`}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        v{m.model_version}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
