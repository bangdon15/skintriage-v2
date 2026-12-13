import crypto from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface DayHours {
  enabled: boolean;
  start: string;
  end: string;
}

export type WeeklySchedule = Record<DayKey, DayHours>;

export interface ImpressionTemplateItem {
  id: string;
  category: 'suspicious' | 'not_suspicious';
  title: string;
  nextStep: string;
}

export interface TemplateAcceptanceEntry {
  version: number;
  acceptedAt: string;
  acceptedBy: string;
}

export interface PracticeMaterialItem {
  title: string;
  url: string;
  kind: 'educational' | 'promotional';
}

export const DAY_KEYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const DEFAULT_BUSINESS_HOURS: WeeklySchedule = {
  mon: { enabled: true, start: '09:00', end: '17:00' },
  tue: { enabled: true, start: '09:00', end: '17:00' },
  wed: { enabled: true, start: '09:00', end: '17:00' },
  thu: { enabled: true, start: '09:00', end: '17:00' },
  fri: { enabled: true, start: '09:00', end: '17:00' },
  sat: { enabled: false, start: '09:00', end: '17:00' },
  sun: { enabled: false, start: '09:00', end: '17:00' }
};

export const DEFAULT_IMPRESSION_TEMPLATES: ImpressionTemplateItem[] = [
  {
    id: 'tpl_suspicious_standard',
    category: 'suspicious',
    title: 'Suspicious — Recommend in-person dermatology visit',
    nextStep: 'Schedule an in-person evaluation with a dermatologist'
  },
  {
    id: 'tpl_suspicious_prompt',
    category: 'suspicious',
    title: 'Suspicious — Recommend prompt in-person visit (within days)',
    nextStep: 'Please be evaluated in person as soon as possible'
  },
  {
    id: 'tpl_not_suspicious',
    category: 'not_suspicious',
    title: 'Not Suspicious at This Time — Monitor for changes',
    nextStep: 'Keep an eye on this spot and return for your 3–6 month follow-up'
  }
];

export function normalizeBusinessHours(raw: unknown): WeeklySchedule {
  const out: WeeklySchedule = {
    mon: { ...DEFAULT_BUSINESS_HOURS.mon },
    tue: { ...DEFAULT_BUSINESS_HOURS.tue },
    wed: { ...DEFAULT_BUSINESS_HOURS.wed },
    thu: { ...DEFAULT_BUSINESS_HOURS.thu },
    fri: { ...DEFAULT_BUSINESS_HOURS.fri },
    sat: { ...DEFAULT_BUSINESS_HOURS.sat },
    sun: { ...DEFAULT_BUSINESS_HOURS.sun }
  };
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  for (const key of DAY_KEYS) {
    const val = src[key];
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      out[key] = {
        enabled: typeof obj.enabled === 'boolean' ? obj.enabled : out[key].enabled,
        start: typeof obj.start === 'string' && /^\d{2}:\d{2}$/.test(obj.start) ? obj.start : out[key].start,
        end: typeof obj.end === 'string' && /^\d{2}:\d{2}$/.test(obj.end) ? obj.end : out[key].end
      };
    }
  }
  return out;
}

export function normalizeImpressionTemplates(raw: unknown): ImpressionTemplateItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_IMPRESSION_TEMPLATES.map((t) => ({ ...t }));
  }
  const parsed: ImpressionTemplateItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const nextStep = typeof obj.nextStep === 'string' ? obj.nextStep.trim() : '';
    if (!title) continue;
    const category = obj.category === 'not_suspicious' ? 'not_suspicious' : 'suspicious';
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `tpl_${category}_${i + 1}`;
    parsed.push({ id, category, title, nextStep });
  }
  return parsed.length > 0 ? parsed : DEFAULT_IMPRESSION_TEMPLATES.map((t) => ({ ...t }));
}

export function normalizeAcceptanceLog(raw: unknown, fallbackVersion: number, fallbackDate?: string | null, fallbackName?: string | null): TemplateAcceptanceEntry[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const clean: TemplateAcceptanceEntry[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const version = Number(obj.version) || 1;
      const acceptedAt = typeof obj.acceptedAt === 'string' ? obj.acceptedAt : new Date().toISOString();
      const acceptedBy = typeof obj.acceptedBy === 'string' ? obj.acceptedBy : (fallbackName || 'Clinician');
      clean.push({ version, acceptedAt, acceptedBy });
    }
    if (clean.length > 0) return clean;
  }
  return [
    {
      version: fallbackVersion || 1,
      acceptedAt: fallbackDate || new Date().toISOString(),
      acceptedBy: fallbackName || 'Clinician'
    }
  ];
}

export function normalizeMaterials(raw: unknown): PracticeMaterialItem[] {
  if (!Array.isArray(raw)) return [];
  const list: PracticeMaterialItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const url = typeof obj.url === 'string' ? obj.url.trim() : '';
    if (!title || !url) continue;
    list.push({
      title: title.slice(0, 140),
      url: url.slice(0, 600),
      kind: obj.kind === 'promotional' ? 'promotional' : 'educational'
    });
  }
  return list;
}

export function parseLesionCoords(
  lesionLocation: string | null | undefined,
  lesionView?: string | null,
  lesionX?: number | null,
  lesionY?: number | null
): { view: 'front' | 'back' | null; x: number | null; y: number | null } {
  const validView = lesionView === 'front' || lesionView === 'back' ? lesionView : null;
  if (validView && typeof lesionX === 'number' && typeof lesionY === 'number') {
    return { view: validView, x: lesionX, y: lesionY };
  }
  if (lesionLocation) {
    const m = lesionLocation.match(/^(front|back):(\d+(?:\.\d+)?)%,(\d+(?:\.\d+)?)%$/i);
    if (m) {
      return {
        view: m[1].toLowerCase() === 'back' ? 'back' : 'front',
        x: Number(m[2]),
        y: Number(m[3])
      };
    }
  }
  return { view: null, x: null, y: null };
}

const JS_DAY_TO_KEY: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/**
 * Counts elapsed operating days based on the clinician's configured weekly schedule.
 */
export function computeBusinessSla(
  createdAtIso: string,
  schedule: WeeklySchedule,
  businessDayLimit = 2
): { elapsedLabel: string; businessDaysElapsed: number; isOverdue: boolean } {
  const created = new Date(createdAtIso);
  if (Number.isNaN(created.getTime())) {
    return { elapsedLabel: 'New', businessDaysElapsed: 0, isOverdue: false };
  }
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - created.getTime());
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const elapsedLabel =
    totalHours < 24
      ? `${totalHours}h ago`
      : `${Math.floor(totalHours / 24)}d ${totalHours % 24}h ago`;

  let operatingDays = 0;
  const cursor = new Date(created.getTime());
  const maxSteps = 60;
  for (let step = 0; step < maxSteps; step++) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor.getTime() > now.getTime()) break;
    const key = JS_DAY_TO_KEY[cursor.getDay()];
    if (schedule[key]?.enabled) {
      operatingDays += 1;
    }
  }

  return {
    elapsedLabel,
    businessDaysElapsed: operatingDays,
    isOverdue: operatingDays >= Math.max(1, businessDayLimit)
  };
}

export function generateJoinCode(): string {
  return crypto.randomBytes(4).toString('hex').toLowerCase();
}

export function parseZipList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((z) => String(z || '').trim())
          .filter((z) => /^\d{5}$/.test(z))
      )
    );
  }
  if (typeof raw === 'string') {
    return Array.from(
      new Set(
        raw
          .split(/[\s,;]+/)
          .map((z) => z.trim())
          .filter((z) => /^\d{5}$/.test(z))
      )
    );
  }
  return [];
}

/**
 * Ensures an authenticated clinician/admin has a linked row in public.dermatologists,
 * a linked organization (Solo practice if none yet), and a default Main office location.
 */
export async function ensureClinicianAndOrgRecords(
  supabase: SupabaseClient,
  userId: string,
  email: string
): Promise<{
  derm: Record<string, unknown>;
  org: Record<string, unknown>;
}> {
  const fallbackName = email
    ? email
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Reviewing Clinician';

  let { data: derm } = await supabase
    .from('dermatologists')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (!derm && email) {
    const { data: byEmail } = await supabase
      .from('dermatologists')
      .select('*')
      .ilike('email', email)
      .maybeSingle();
    if (byEmail) {
      const { data: linked } = await supabase
        .from('dermatologists')
        .update({ user_id: userId, pending_email: false })
        .eq('id', byEmail.id)
        .select('*')
        .single();
      derm = linked || byEmail;
    }
  }

  let org: Record<string, unknown> | null = null;
  if (derm?.organization_id) {
    const { data: existingOrg } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', derm.organization_id)
      .maybeSingle();
    if (existingOrg) org = existingOrg as Record<string, unknown>;
  }

  if (!org) {
    const { data: ownedOrg } = await supabase
      .from('organizations')
      .select('*')
      .eq('admin_user_id', userId)
      .maybeSingle();
    if (ownedOrg) org = ownedOrg as Record<string, unknown>;
  }

  if (!org) {
    const orgName = `${(derm?.name as string) || fallbackName} (Solo)`;
    const { data: createdOrg, error: orgErr } = await supabase
      .from('organizations')
      .insert({
        name: orgName,
        address: (derm?.office_address as string) || 'Main Office',
        join_code: generateJoinCode(),
        accepting_submissions: true,
        approved: true,
        admin_user_id: userId,
        result_contact_mode: 'reviewer_phone'
      })
      .select('*')
      .single();
    if (orgErr || !createdOrg) {
      throw new Error(orgErr?.message || 'Unable to provision organization record');
    }
    org = createdOrg as Record<string, unknown>;
  }

  if (!derm) {
    const nowIso = new Date().toISOString();
    const { data: createdDerm, error: dermErr } = await supabase
      .from('dermatologists')
      .insert({
        user_id: userId,
        name: fallbackName,
        email: email || null,
        pending_email: false,
        account_type: 'practice',
        organization_id: org.id,
        clinical_role: 'physician',
        business_hours_schedule: DEFAULT_BUSINESS_HOURS,
        email_alerts_enabled: true,
        impression_templates: DEFAULT_IMPRESSION_TEMPLATES,
        template_version: 1,
        template_acceptance_log: [
          {
            version: 1,
            acceptedAt: nowIso,
            acceptedBy: fallbackName
          }
        ],
        approved: true,
        accepting_submissions: true
      })
      .select('*')
      .single();
    if (dermErr || !createdDerm) {
      throw new Error(dermErr?.message || 'Unable to provision dermatologist profile');
    }
    derm = createdDerm;
  } else if (!derm.organization_id) {
    const { data: updatedDerm } = await supabase
      .from('dermatologists')
      .update({ organization_id: org.id })
      .eq('id', derm.id)
      .select('*')
      .single();
    if (updatedDerm) derm = updatedDerm;
  }

  // Ensure the organization has at least one Practice Location (Main office)
  const { data: existingLocs } = await supabase
    .from('practice_locations')
    .select('id')
    .eq('organization_id', org.id)
    .limit(1);

  if (!existingLocs || existingLocs.length === 0) {
    const { data: newLoc } = await supabase
      .from('practice_locations')
      .insert({
        organization_id: org.id,
        name: 'Main office',
        address: (derm.office_address as string) || (org.address as string) || '',
        zip_code: (derm.zip_code as string) || '32159',
        phone: (derm.phone as string) || null,
        active: true,
        appointment_clinician_policy: 'different_allowed'
      })
      .select('id')
      .single();

    if (newLoc?.id && derm?.id) {
      await supabase
        .from('dermatologist_locations')
        .upsert(
          { dermatologist_id: derm.id, location_id: newLoc.id },
          { onConflict: 'dermatologist_id,location_id' }
        );
    }
  }

  return { derm: derm as Record<string, unknown>, org };
}
