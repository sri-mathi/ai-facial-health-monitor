"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function ProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [webcamConsent, setWebcamConsent] = useState(false);
  const [storageConsent, setStorageConsent] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const loadProfile = async () => {
      const supabase = createClient();
      if (!supabase) {
        setLoading(false);
        return;
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      setUserEmail(user.email ?? null);

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle();
      if (profile?.full_name) setFullName(profile.full_name);

      const { data: consent } = await supabase
        .from("user_consents")
        .select("webcam_consent, data_storage_consent")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (consent) {
        setWebcamConsent(Boolean(consent.webcam_consent));
        setStorageConsent(Boolean(consent.data_storage_consent));
      }
      setLoading(false);
    };
    loadProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("profiles")
      .upsert({ id: user.id, full_name: fullName });

    await supabase.from("user_consents").insert({
      user_id: user.id,
      webcam_consent: webcamConsent,
      data_storage_consent: storageConsent,
    });

    setStatusMsg("Profile and consent preferences saved.");
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/login");
    router.refresh();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-sm text-slate-400">
        Loading profile...
      </div>
    );
  }

  if (!userEmail) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <Card>
          <CardHeader>
            <CardTitle>Sign In Required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-400">
            <p>Sign in to manage your profile and consent preferences.</p>
            <Link
              href="/login"
              className="inline-flex rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              Go to Sign In
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Profile & Consent</h1>
          <p className="text-xs text-slate-400">{userEmail}</p>
        </div>
        <Badge variant="measured">Authenticated</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Research Participant Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={webcamConsent}
                onChange={(e) => setWebcamConsent(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900"
              />
              I consent to local in-browser webcam rPPG processing (no raw video uploaded).
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={storageConsent}
                onChange={(e) => setStorageConsent(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900"
              />
              I consent to saving anonymized measurement summaries to my Supabase history.
            </label>

            {statusMsg && (
              <p className="text-xs text-emerald-300">{statusMsg}</p>
            )}

            <div className="flex items-center gap-3 pt-2">
              <Button type="submit">Save Preferences</Button>
              <Button type="button" variant="destructive" onClick={handleSignOut}>
                Sign Out
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

