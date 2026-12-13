-- Skin Triage v2 — Option 1 Provider & Company Portal Migration
-- Idempotent migration adding visual body map coordinates, versioned clinical
-- impression templates + acceptance logs, clinician profile settings, custom
-- daily business hours, and practice result-contact controls.

alter table public.organizations
  add column if not exists result_contact_mode text not null default 'reviewer_phone',
  add column if not exists result_contact_custom text;

alter table public.dermatologists
  add column if not exists business_hours_schedule jsonb not null default '{}'::jsonb,
  add column if not exists email_alerts_enabled boolean not null default true,
  add column if not exists impression_templates jsonb not null default '[]'::jsonb,
  add column if not exists template_version integer not null default 1,
  add column if not exists template_acceptance_log jsonb not null default '[]'::jsonb,
  add column if not exists customer_service_email text,
  add column if not exists booking_link_in_person text,
  add column if not exists booking_link_telehealth text,
  add column if not exists service_zips text[] not null default '{}',
  add column if not exists materials_links jsonb not null default '[]'::jsonb;

alter table public.submissions
  add column if not exists lesion_view text,
  add column if not exists lesion_x double precision,
  add column if not exists lesion_y double precision,
  add column if not exists assessment_template_id text,
  add column if not exists assessment_template_version integer,
  add column if not exists assessment_template_title text,
  add column if not exists assessment_next_step text;

grant all privileges on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;

notify pgrst, 'reload schema';
