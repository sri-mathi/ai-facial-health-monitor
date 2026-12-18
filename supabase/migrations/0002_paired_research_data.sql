-- Phase 9: Paired Webcam Numerical Feature & Reference Measurement Collection
-- Stores pseudonymous participant IDs, extracted numerical features, device/lighting
-- metadata, and optional validated reference measurements. NEVER stores raw video.

create table if not exists public.paired_research_samples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  participant_code text not null,
  consent_confirmed boolean not null check (consent_confirmed = true),
  lighting_quality text,
  signal_quality numeric(5, 2),
  rppg_bpm numeric(6, 2),
  extracted_features jsonb not null default '{}'::jsonb,
  device_metadata jsonb not null default '{}'::jsonb,
  ref_sbp numeric(6, 2),
  ref_dbp numeric(6, 2),
  ref_hba1c numeric(5, 2),
  ref_total_chol numeric(6, 2),
  ref_ldl numeric(6, 2),
  ref_hdl numeric(6, 2),
  created_at timestamptz not null default now()
);

create index if not exists idx_paired_research_user_participant
  on public.paired_research_samples(user_id, participant_code, created_at desc);

alter table public.paired_research_samples enable row level security;

create policy "Users can view own paired research samples"
  on public.paired_research_samples for select
  using (auth.uid() = user_id);

create policy "Users can insert own paired research samples"
  on public.paired_research_samples for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own paired research samples"
  on public.paired_research_samples for delete
  using (auth.uid() = user_id);

