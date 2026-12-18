-- AI Facial Health Monitor — Initial Database Schema & RLS Policies
-- Research Prototype: Stores anonymized session metrics and user consent only.
-- No raw webcam video or biometric identity embeddings are stored.

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Automatically create profile on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Measurement Sessions
create table if not exists public.measurement_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  session_status text not null default 'in_progress'
    check (session_status in ('in_progress', 'completed', 'failed_quality', 'cancelled')),
  signal_quality numeric(5, 2),
  device_metadata jsonb not null default '{}'::jsonb
);

create index if not exists idx_measurement_sessions_user_id
  on public.measurement_sessions(user_id, started_at desc);

alter table public.measurement_sessions enable row level security;

create policy "Users can view own measurement sessions"
  on public.measurement_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert own measurement sessions"
  on public.measurement_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own measurement sessions"
  on public.measurement_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own measurement sessions"
  on public.measurement_sessions for delete
  using (auth.uid() = user_id);

-- 3. Measurements
create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.measurement_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  parameter text not null
    check (parameter in ('heart_rate', 'blood_pressure', 'blood_glucose', 'cholesterol')),
  estimated_value numeric(10, 3),
  secondary_value numeric(10, 3),
  unit text not null,
  prediction_target text not null,
  model_status text not null
    check (model_status in ('measured_estimate', 'experimental_prediction', 'research_simulation', 'unavailable')),
  confidence numeric(5, 4),
  signal_quality numeric(5, 2),
  model_version text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_measurements_session_id
  on public.measurements(session_id);

create index if not exists idx_measurements_user_id
  on public.measurements(user_id, created_at desc);

alter table public.measurements enable row level security;

create policy "Users can view own measurements"
  on public.measurements for select
  using (auth.uid() = user_id);

create policy "Users can insert own measurements"
  on public.measurements for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own measurements"
  on public.measurements for delete
  using (auth.uid() = user_id);

-- 4. Model Versions (read-only registry for transparency)
create table if not exists public.model_versions (
  id uuid primary key default gen_random_uuid(),
  parameter text not null
    check (parameter in ('heart_rate', 'blood_pressure', 'blood_glucose', 'cholesterol')),
  model_name text not null,
  version text not null,
  validation_status text not null
    check (validation_status in ('validated_prototype', 'experimental', 'research_only', 'unavailable')),
  training_dataset text,
  evaluation_metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (parameter, model_name, version)
);

alter table public.model_versions enable row level security;

create policy "Model versions are readable by everyone"
  on public.model_versions for select
  using (true);

-- Seed initial honest model registry entries
insert into public.model_versions (parameter, model_name, version, validation_status, training_dataset, evaluation_metrics)
values
  (
    'heart_rate',
    'rPPG POS/CHROM + Bandpass FFT',
    '0.1.0-alpha',
    'validated_prototype',
    'Signal-processing pipeline (0.7-3.5 Hz); pending webcam & reference validation in Phase 3',
    '{"bandpass_hz": [0.7, 3.5], "sqi_required": true}'::jsonb
  ),
  (
    'blood_pressure',
    'rPPG Morphology Regression Interface',
    '0.1.0-untrained',
    'unavailable',
    'None (no paired facial video + BP reference dataset loaded)',
    '{"status": "unavailable", "reason": "Awaiting paired dataset in Phase 4"}'::jsonb
  ),
  (
    'blood_glucose',
    'RGB/NIR Glucose & HbA1c Research Module',
    '0.1.0-research',
    'research_only',
    'None (ordinary RGB webcam rPPG cannot directly measure blood glucose)',
    '{"status": "research_only", "hardware_note": "NIR/Raman spectroscopy required for direct optical sensing"}'::jsonb
  ),
  (
    'cholesterol',
    'Optical Lipid Spectroscopy Research Module',
    '0.1.0-research',
    'research_only',
    'None (requires NIR/Raman/diffuse reflectance spectral hardware)',
    '{"status": "research_only", "targets": ["total_cholesterol", "ldl", "hdl"]}'::jsonb
  )
on conflict (parameter, model_name, version) do nothing;

-- 5. User Consents
create table if not exists public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  webcam_consent boolean not null default false,
  data_storage_consent boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_consents_user_id
  on public.user_consents(user_id, created_at desc);

alter table public.user_consents enable row level security;

create policy "Users can view own consents"
  on public.user_consents for select
  using (auth.uid() = user_id);

create policy "Users can insert own consents"
  on public.user_consents for insert
  with check (auth.uid() = user_id);

create policy "Users can update own consents"
  on public.user_consents for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

