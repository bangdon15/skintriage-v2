-- Skin Triage v2 — HHS Safe Harbor Split Architecture Schema for Supabase
-- =========================================================================
-- PRIVACY & HIPAA DESIGN (TrueVault + HHS Recommended Split):
--   * TrueVault ("Skin Triage v2" vault) stores Patient PII (name, DOB, email,
--     phone, full 5-digit ZIP) + uploaded skin lesion photos (encrypted BLOBs).
--   * Supabase stores ONLY de-identified medical/clinical answers, opaque
--     TrueVault pointers (truevault_document_id, truevault_blob_ids), auth
--     roles, practice directory, and non-clinical subscription credits.

create extension if not exists "pgcrypto";

-- 1. User Profiles & Roles (linked 1-to-1 with auth.users; NO clinical PII)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'patient' check (role in ('patient', 'dermatologist', 'practice_admin', 'admin')),
  truevault_pii_doc_id text,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper: check if current authenticated user is an admin (avoids RLS recursion)
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Trigger: auto-create profile whenever a new user signs up in Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'patient')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Organizations & Practice Locations (non-patient business directory)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  allowed_domain text,
  join_code text,
  accepting_submissions boolean not null default false,
  approved boolean not null default false,
  admin_user_id uuid references auth.users(id) on delete set null,
  customer_service_email text,
  booking_link_in_person text,
  booking_link_telehealth text,
  service_zips text[] not null default '{}',
  materials_links jsonb not null default '[]'::jsonb,
  result_contact_mode text not null default 'reviewer_phone',
  result_contact_custom text,
  created_at timestamptz not null default now()
);

create table if not exists public.practice_locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  address text not null default '',
  zip_code text not null,
  phone text,
  active boolean not null default true,
  latitude double precision,
  longitude double precision,
  customer_service_email text,
  booking_link_in_person text,
  booking_link_telehealth text,
  service_zips text[] not null default '{}',
  appointment_clinician_policy text not null default 'different_allowed',
  designated_appointment_clinicians text,
  created_at timestamptz not null default now()
);

-- 3. Dermatologists / Reviewing Clinicians
create table if not exists public.dermatologists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text,
  pending_email boolean not null default false,
  account_type text not null default 'practice',
  organization_id uuid references public.organizations(id) on delete set null,
  clinical_role text not null default 'physician',
  credentials text,
  npi_number text,
  avatar_url text,
  license_number text,
  phone text,
  office_address text,
  zip_code text,
  latitude double precision,
  longitude double precision,
  business_hours_start text default '09:00',
  business_hours_end text default '17:00',
  business_days text[] default '{Mon,Tue,Wed,Thu,Fri}',
  business_hours_schedule jsonb not null default '{}'::jsonb,
  insurance_accepted text[] default '{}',
  email_alerts_enabled boolean not null default true,
  impression_templates jsonb not null default '[]'::jsonb,
  template_version integer not null default 1,
  template_acceptance_log jsonb not null default '[]'::jsonb,
  customer_service_email text,
  booking_link_in_person text,
  booking_link_telehealth text,
  service_zips text[] not null default '{}',
  materials_links jsonb not null default '[]'::jsonb,
  approved boolean not null default false,
  accepting_submissions boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.dermatologist_locations (
  dermatologist_id uuid not null references public.dermatologists(id) on delete cascade,
  location_id uuid not null references public.practice_locations(id) on delete cascade,
  primary key (dermatologist_id, location_id)
);

-- 4. De-identified Clinical Submissions (HHS Safe Harbor Split)
--    NO patient name, exact DOB, email, phone, or street address is stored here.
--    PII & skin photos reside exclusively in TrueVault via opaque UUID references.
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  tracking_id text unique not null,
  user_id uuid references auth.users(id) on delete set null,
  truevault_document_id text,
  truevault_blob_ids text[] not null default '{}',

  -- De-identified clinical intake data
  gender text,
  age_group text,
  sun_exposure text,
  sunburns text,
  spot_duration text,
  spot_changed text,
  lesion_location text,
  lesion_view text,
  lesion_x double precision,
  lesion_y double precision,
  skin_type text,
  mole_count text,
  tanning_bed_use text,
  medical_history jsonb not null default '{}'::jsonb,
  gender_pref text,
  zip_prefix text,
  latitude double precision,
  longitude double precision,

  -- Triage & assessment workflow state (Barry's CONSUMERS.docx rules)
  parent_submission_id uuid references public.submissions(id) on delete set null,
  parent_tracking_id text,
  is_retake boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'in_review', 'reviewed', 'do_over')),
  assessment text check (assessment in ('suspicious', 'not_suspicious', 'retake') or assessment is null),
  diagnosis text check (diagnosis in ('suspicious', 'non_suspicious') or diagnosis is null),
  triage_category text,
  assessment_template_id text,
  assessment_template_version integer,
  assessment_template_title text,
  assessment_next_step text,
  clinical_notes text,
  followup_months integer check (followup_months between 3 and 6 or followup_months is null),
  followup_due_at timestamptz,
  consumer_decision text check (consumer_decision in ('booked_provider', 'own_provider', 'followup_scheduled', 'viewed_resources') or consumer_decision is null),
  consumer_decision_at timestamptz,
  consumer_decision_notes text,
  consumer_viewed_at timestamptz,
  contact_status text not null default 'pending' check (contact_status in ('pending', 'reached', 'unreachable_certified_letter')),
  assigned_derm_id uuid references public.dermatologists(id) on delete set null,
  assigned_location_id uuid references public.practice_locations(id) on delete set null,
  reviewed_at timestamptz,
  payment_intent_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_submissions_tracking_id on public.submissions(tracking_id);
create index if not exists idx_submissions_user_id on public.submissions(user_id);
create index if not exists idx_submissions_status on public.submissions(status);

-- 5. Waitlist Leads (non-clinical coverage interest)
create table if not exists public.waitlist_leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  zip_code text not null,
  city text,
  state text,
  created_at timestamptz not null default now()
);

-- 6. Non-Clinical Subscription Credits & Payment Fulfillment
create table if not exists public.user_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  livemode boolean not null default false,
  credits_remaining integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (email, livemode)
);

create index if not exists idx_user_credits_user_id on public.user_credits(user_id);

create table if not exists public.payment_records (
  payment_intent_id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  email text,
  credits integer not null default 5,
  livemode boolean not null default false,
  source text not null default 'confirm',
  fulfilled_at timestamptz not null default now()
);

-- 7. Operational Platform Settings
create table if not exists public.admin_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

insert into public.admin_settings (key, value) values
  ('demo_mode', 'true'),
  ('assignment_radius_miles', '50'),
  ('assignment_strategy', 'balanced'),
  ('max_active_cases', '20'),
  ('workload_weight', '50'),
  ('review_time_limit_bdays', '2')
on conflict (key) do nothing;

-- =========================================================================
-- 8. Row Level Security (RLS) Policies
-- =========================================================================
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.practice_locations enable row level security;
alter table public.dermatologists enable row level security;
alter table public.dermatologist_locations enable row level security;
alter table public.submissions enable row level security;
alter table public.waitlist_leads enable row level security;
alter table public.user_credits enable row level security;
alter table public.payment_records enable row level security;
alter table public.admin_settings enable row level security;

-- Profiles: users read their own profile; admins read/update all
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin" on public.profiles
  for update using (public.is_admin());

-- Submissions: users read only their own de-identified submissions; assigned derms & admins can read/update
drop policy if exists "submissions_select_own_or_admin" on public.submissions;
create policy "submissions_select_own_or_admin" on public.submissions
  for select using (
    auth.uid() = user_id
    or public.is_admin()
    or exists (
      select 1 from public.dermatologists d
      where d.id = submissions.assigned_derm_id
        and d.user_id = auth.uid()
    )
  );

drop policy if exists "submissions_update_clinician_or_admin" on public.submissions;
create policy "submissions_update_clinician_or_admin" on public.submissions
  for update using (
    public.is_admin()
    or exists (
      select 1 from public.dermatologists d
      where d.id = submissions.assigned_derm_id
        and d.user_id = auth.uid()
    )
  );

-- User Credits: users read only their own credits; admins read all
drop policy if exists "user_credits_select_own_or_admin" on public.user_credits;
create policy "user_credits_select_own_or_admin" on public.user_credits
  for select using (auth.uid() = user_id or public.is_admin());

-- Payment Records: users read their own payment records; admins read all
drop policy if exists "payment_records_select_own_or_admin" on public.payment_records;
create policy "payment_records_select_own_or_admin" on public.payment_records
  for select using (auth.uid() = user_id or public.is_admin());

-- Organizations & Practice Locations: readable for coverage lookup, admin write
drop policy if exists "organizations_select_approved_or_admin" on public.organizations;
create policy "organizations_select_approved_or_admin" on public.organizations
  for select using (approved = true or public.is_admin());

drop policy if exists "organizations_admin_all" on public.organizations;
create policy "organizations_admin_all" on public.organizations
  for all using (public.is_admin());

drop policy if exists "practice_locations_select_active_or_admin" on public.practice_locations;
create policy "practice_locations_select_active_or_admin" on public.practice_locations
  for select using (active = true or public.is_admin());

drop policy if exists "practice_locations_admin_all" on public.practice_locations;
create policy "practice_locations_admin_all" on public.practice_locations
  for all using (public.is_admin());

-- Dermatologists, Waitlist, Admin Settings: admin access (backend service role bypasses RLS)
drop policy if exists "dermatologists_select_self_or_admin" on public.dermatologists;
create policy "dermatologists_select_self_or_admin" on public.dermatologists
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "dermatologists_admin_all" on public.dermatologists;
create policy "dermatologists_admin_all" on public.dermatologists
  for all using (public.is_admin());

drop policy if exists "dermatologist_locations_admin_all" on public.dermatologist_locations;
create policy "dermatologist_locations_admin_all" on public.dermatologist_locations
  for all using (public.is_admin());

drop policy if exists "waitlist_leads_admin_all" on public.waitlist_leads;
create policy "waitlist_leads_admin_all" on public.waitlist_leads
  for all using (public.is_admin());

drop policy if exists "admin_settings_admin_all" on public.admin_settings;
create policy "admin_settings_admin_all" on public.admin_settings
  for all using (public.is_admin());

-- =========================================================================
-- 9. Explicit Role Grants (required for Supabase API roles + sb_secret_)
-- =========================================================================
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.organizations, public.practice_locations to anon;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

notify pgrst, 'reload schema';
