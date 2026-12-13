export interface ClinicalRoleOption {
  value: 'physician' | 'physician_assistant' | 'nurse_practitioner';
  label: string;
}

export const CLINICAL_ROLES: ClinicalRoleOption[] = [
  { value: 'physician', label: 'Dermatologist / physician' },
  { value: 'physician_assistant', label: 'Physician assistant (PA)' },
  { value: 'nurse_practitioner', label: 'Nurse practitioner (NP)' }
];

export interface AdminMaterialLink {
  title: string;
  url: string;
  storage_path?: string;
  kind: 'educational' | 'promotional';
}

export interface AdminOrganization {
  id: string;
  name: string;
  address: string;
  allowed_domain: string;
  join_code: string;
  accepting_submissions: boolean;
  approved: boolean;
  admin_user_id: string | null;
  created_at: string;
  customer_service_email: string;
  booking_link_in_person: string;
  booking_link_telehealth: string;
  service_zips: string[];
  materials_links: AdminMaterialLink[];
}

export interface AdminPracticeLocation {
  id: string;
  organization_id: string;
  name: string;
  address: string;
  zip_code: string;
  phone: string;
  active: boolean;
  latitude: number | null;
  longitude: number | null;
  customer_service_email: string;
  booking_link_in_person: string;
  booking_link_telehealth: string;
  service_zips: string[];
  appointment_clinician_policy: 'same_reviewer_only' | 'different_allowed';
  designated_appointment_clinicians: string | null;
  materials_links?: AdminMaterialLink[];
}

export interface AdminOpsAccount {
  user_id: string;
  organization_id: string;
  email: string;
  name: string;
  role: 'owner' | 'manager';
  last_sign_in_at: string | null;
  agreement: {
    version: string;
    accepted_at: string;
    ip_address?: string;
  } | null;
}

export interface AdminAgreementSnapshot {
  entityName?: string;
  practiceName?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  noticeEmail?: string;
}

export interface AdminAgreement {
  id: string;
  accepted_at: string;
  email: string;
  agreement_version: string;
  terms_version: string;
  account_type: string;
  org_name?: string;
  ip_address?: string;
  user_agent: string;
  locale: string;
  referrer: string;
  signature_method: string;
  acknowledgement_text: string;
  provider_info_snapshot?: AdminAgreementSnapshot;
}

export interface AdminDermatologist {
  id: string;
  name: string;
  email: string | null;
  pending_email: boolean;
  account_type: 'practice' | 'individual';
  organization_id: string | null;
  clinical_role: 'physician' | 'physician_assistant' | 'nurse_practitioner';
  credentials: string | null;
  npi_number: string | null;
  avatar_url: string;
  license_number: string;
  phone: string;
  office_address: string;
  zip_code: string;
  latitude: number | null;
  longitude: number | null;
  business_hours_start: string;
  business_hours_end: string;
  business_days: string[];
  insurance_accepted: string[];
  approved: boolean;
  accepting_submissions: boolean;
  created_at: string;
  agreements: AdminAgreement[];
}

export interface AdminDermLocationLink {
  dermatologist_id: string;
  location_id: string;
}

export interface AdminSubmission {
  id: string;
  tracking_id?: string;
  user_id: string;
  status: 'pending' | 'reviewed' | 'do_over';
  diagnosis: 'suspicious' | 'non_suspicious' | null;
  contact_status?: string;
  assigned_derm_id: string | null;
  assigned_location_id: string | null;
  latitude: number | null;
  longitude: number | null;
  zip_code: string;
  officeDistances: Record<string, number>;
  created_at: string;
  _assignNote?: string;
}

export interface AdminEndUser {
  id: string;
  email: string;
  role: 'patient' | 'dermatologist' | 'practice_admin' | 'admin';
  submissionCount: number;
  created_at: string;
}

export interface AdminWaitlistLead {
  id: string;
  email: string;
  zip_code: string;
  city: string;
  state: string;
  created_at: string;
}

export interface AdminCoveredZip {
  zip: string;
  city: string;
  state: string;
  lat: number | null;
  lng: number | null;
  source: 'dermatologist' | 'office' | 'service_zip';
  entityName: string;
  active: boolean;
}

export interface AdminSettings {
  assignment_radius_miles: string;
  assignment_strategy: 'closest' | 'balanced' | 'round_robin';
  max_active_cases: string;
  workload_weight: string;
  review_time_limit_bdays: string;
}

export interface AdminState {
  demoMode: boolean;
  settings: AdminSettings;
  organizations: AdminOrganization[];
  practice_locations: AdminPracticeLocation[];
  ops_accounts: AdminOpsAccount[];
  dermatologists: AdminDermatologist[];
  dermatologist_locations: AdminDermLocationLink[];
  submissions: AdminSubmission[];
  users: AdminEndUser[];
  waitlist_leads: AdminWaitlistLead[];
  covered_zips?: AdminCoveredZip[];
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'destructive';
}

export interface ConfirmDialogSpec {
  title: string;
  description?: string;
  destructive?: boolean;
  confirmLabel?: string;
  onConfirm: () => void;
}

export function uuid8(): string {
  if (typeof window !== 'undefined' && window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(16).slice(2, 10);
}

export function genTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#';
  let out = '';
  for (let i = 0; i < 14; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function parseZips(raw: string): string[] {
  const list = String(raw || '')
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const z of list) {
    if (!/^\d{5}$/.test(z)) throw new Error(`"${z}" must be a 5-digit ZIP code`);
  }
  return Array.from(new Set(list));
}

export function isValidHttps(url: string): string {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  if (!/^https:\/\/\S+$/.test(trimmed)) throw new Error('Each linked URL must start with https://');
  return trimmed;
}

export function calcTimeLeft(
  createdAt: string,
  limitBdays: number,
  startStr?: string | null,
  endStr?: string | null
): { hours: number; minutes: number; overdue: boolean; totalMinutesLeft: number } {
  const sParts = (startStr || '09:00').split(':');
  const eParts = (endStr || '17:00').split(':');
  const sH = parseInt(sParts[0], 10);
  const sM = parseInt(sParts[1] || '0', 10);
  const eH = parseInt(eParts[0], 10);
  const eM = parseInt(eParts[1] || '0', 10);
  const dayMins = eH * 60 + eM - (sH * 60 + sM);
  if (dayMins <= 0) return { hours: 0, minutes: 0, overdue: true, totalMinutesLeft: 0 };

  const targetMins = limitBdays * dayMins;
  const start = new Date(createdAt);
  const now = new Date();
  let elapsed = 0;
  const cur = new Date(start);
  let guard = 0;
  while (cur < now && guard++ < 400) {
    const dow = cur.getDay();
    if (dow !== 0 && dow !== 6) {
      const dayStart = new Date(cur);
      dayStart.setHours(sH, sM, 0, 0);
      const dayEnd = new Date(cur);
      dayEnd.setHours(eH, eM, 0, 0);
      const from = cur > dayStart ? cur : dayStart;
      const to = now < dayEnd ? now : dayEnd;
      if (from < to) elapsed += (to.getTime() - from.getTime()) / 60000;
    }
    const next = new Date(cur);
    next.setDate(next.getDate() + 1);
    next.setHours(sH, sM, 0, 0);
    if (next <= cur) next.setDate(cur.getDate() + 1);
    cur.setTime(next.getTime());
  }
  const left = targetMins - elapsed;
  if (left <= 0) return { hours: 0, minutes: 0, overdue: true, totalMinutesLeft: 0 };
  return {
    hours: Math.floor(left / 60),
    minutes: Math.floor(left % 60),
    overdue: false,
    totalMinutesLeft: left
  };
}

/**
 * Clean empty initial state — zero dummy seed data.
 * Populated live from Supabase Pro via GET /api/admin/data.
 */
export function createInitialAdminState(): AdminState {
  return {
    demoMode: true,
    settings: {
      assignment_radius_miles: '50',
      assignment_strategy: 'balanced',
      max_active_cases: '20',
      workload_weight: '50',
      review_time_limit_bdays: '2'
    },
    organizations: [],
    practice_locations: [],
    ops_accounts: [],
    dermatologists: [],
    dermatologist_locations: [],
    submissions: [],
    users: [],
    waitlist_leads: [],
    covered_zips: []
  };
}
