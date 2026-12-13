export type UserRole = 'patient' | 'dermatologist' | 'practice_admin' | 'admin';
export type ClinicalRole = 'physician' | 'physician_assistant' | 'nurse_practitioner';

export type SubmissionStatus = 'pending' | 'in_review' | 'reviewed' | 'do_over';
export type SubmissionAssessment = 'suspicious' | 'not_suspicious' | 'retake' | null;
export type SubmissionDiagnosis = 'suspicious' | 'non_suspicious' | null;
export type ConsumerDecision = 'booked_provider' | 'own_provider' | 'followup_scheduled' | 'viewed_resources' | null;
export type ContactStatus = 'pending' | 'reached' | 'unreachable_certified_letter';
export type AppointmentPolicy = 'different_allowed' | 'same_reviewer_only';

export interface ProfileRow {
  id: string;
  role: UserRole;
  truevault_pii_doc_id?: string | null;
  must_change_password?: boolean;
  created_at: string;
  updated_at: string;
}

export interface PracticeMaterial {
  title: string;
  url: string;
  storage_path?: string;
  kind: 'educational' | 'promotional';
}

export interface DayBusinessHours {
  enabled: boolean;
  start: string;
  end: string;
}

export type WeeklyBusinessHours = Record<
  'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun',
  DayBusinessHours
>;

export interface ClinicalImpressionTemplate {
  id: string;
  category: 'suspicious' | 'not_suspicious';
  title: string;
  nextStep: string;
}

export interface TemplateAcceptanceRecord {
  version: number;
  acceptedAt: string;
  acceptedBy: string;
}

export interface OrganizationRow {
  id: string;
  name: string;
  address: string;
  allowed_domain?: string | null;
  join_code?: string | null;
  accepting_submissions: boolean;
  approved: boolean;
  admin_user_id?: string | null;
  created_at: string;
  customer_service_email?: string | null;
  booking_link_in_person?: string | null;
  booking_link_telehealth?: string | null;
  service_zips: string[];
  materials_links: PracticeMaterial[];
  result_contact_mode?: 'reviewer_phone' | 'practice_email' | 'office_phone' | 'custom' | string;
  result_contact_custom?: string | null;
}

export interface PracticeLocationRow {
  id: string;
  organization_id: string;
  name: string;
  address: string;
  zip_code: string;
  phone?: string | null;
  active: boolean;
  latitude?: number | null;
  longitude?: number | null;
  customer_service_email?: string | null;
  booking_link_in_person?: string | null;
  booking_link_telehealth?: string | null;
  service_zips: string[];
  appointment_clinician_policy: AppointmentPolicy;
  designated_appointment_clinicians?: string | null;
}

export interface AgreementSnapshot {
  entityName?: string;
  practiceName?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  noticeEmail?: string;
}

export interface ProviderAgreementRow {
  id: string;
  accepted_at: string;
  email: string;
  agreement_version: string;
  terms_version: string;
  account_type: string;
  org_name?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  locale?: string | null;
  referrer?: string | null;
  signature_method?: string | null;
  acknowledgement_text?: string | null;
  provider_info_snapshot?: AgreementSnapshot | null;
}

export interface DermatologistRow {
  id: string;
  user_id?: string | null;
  name: string;
  email: string | null;
  pending_email: boolean;
  account_type: 'practice' | 'individual' | string;
  organization_id: string | null;
  clinical_role: ClinicalRole;
  credentials?: string | null;
  npi_number?: string | null;
  avatar_url?: string | null;
  license_number?: string | null;
  phone?: string | null;
  office_address?: string | null;
  zip_code?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  business_hours_start?: string | null;
  business_hours_end?: string | null;
  business_days?: string[];
  business_hours_schedule?: Partial<WeeklyBusinessHours> | null;
  insurance_accepted?: string[];
  email_alerts_enabled?: boolean;
  impression_templates?: ClinicalImpressionTemplate[];
  template_version?: number;
  template_acceptance_log?: TemplateAcceptanceRecord[];
  customer_service_email?: string | null;
  booking_link_in_person?: string | null;
  booking_link_telehealth?: string | null;
  service_zips?: string[];
  materials_links?: PracticeMaterial[];
  approved: boolean;
  accepting_submissions: boolean;
  created_at: string;
  agreements?: ProviderAgreementRow[];
}

export interface MedicalHistoryFlags {
  noHistory?: boolean;
  familyMelanoma?: boolean;
  familyOther?: boolean;
  personalHistory?: boolean;
  immunosuppressed?: boolean;
}

export interface SubmissionRow {
  id: string;
  tracking_id?: string | null;
  user_id: string | null;
  truevault_document_id?: string | null;
  truevault_blob_ids?: string[];
  gender?: string | null;
  age_group?: string | null;
  sun_exposure?: string | null;
  sunburns?: string | null;
  spot_duration?: string | null;
  spot_changed?: string | null;
  lesion_location?: string | null;
  lesion_view?: 'front' | 'back' | string | null;
  lesion_x?: number | null;
  lesion_y?: number | null;
  skin_type?: string | null;
  mole_count?: string | null;
  tanning_bed_use?: string | null;
  medical_history?: MedicalHistoryFlags | null;
  gender_pref?: string | null;
  zip_prefix?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  parent_submission_id?: string | null;
  parent_tracking_id?: string | null;
  is_retake?: boolean;
  status: SubmissionStatus;
  assessment?: SubmissionAssessment;
  diagnosis: SubmissionDiagnosis;
  triage_category?: string | null;
  assessment_template_id?: string | null;
  assessment_template_version?: number | null;
  assessment_template_title?: string | null;
  assessment_next_step?: string | null;
  clinical_notes?: string | null;
  followup_months?: number | null;
  followup_due_at?: string | null;
  consumer_decision?: ConsumerDecision;
  consumer_decision_at?: string | null;
  consumer_decision_notes?: string | null;
  consumer_viewed_at?: string | null;
  contact_status?: ContactStatus;
  assigned_derm_id: string | null;
  assigned_location_id: string | null;
  reviewed_at?: string | null;
  payment_intent_id?: string | null;
  officeDistances?: Record<string, number>;
  created_at: string;
  updated_at?: string;
  _assignNote?: string;
}

export interface WaitlistLeadRow {
  id: string;
  email: string | null;
  zip_code: string;
  city?: string | null;
  state?: string | null;
  created_at: string;
}

export interface UserCreditRow {
  id: string;
  user_id?: string | null;
  email: string;
  livemode: boolean;
  credits_remaining: number;
  updated_at: string;
}

export interface PaymentRecordRow {
  payment_intent_id: string;
  user_id?: string | null;
  email?: string | null;
  credits: number;
  livemode: boolean;
  source: string;
  fulfilled_at: string;
}

export interface AdminSettingRow {
  key: string;
  value: string;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Partial<ProfileRow> & { id: string };
        Update: Partial<ProfileRow>;
      };
      organizations: {
        Row: OrganizationRow;
        Insert: Partial<OrganizationRow> & { name: string; address: string };
        Update: Partial<OrganizationRow>;
      };
      practice_locations: {
        Row: PracticeLocationRow;
        Insert: Partial<PracticeLocationRow> & { organization_id: string; name: string; zip_code: string };
        Update: Partial<PracticeLocationRow>;
      };
      dermatologists: {
        Row: DermatologistRow;
        Insert: Partial<DermatologistRow> & { name: string };
        Update: Partial<DermatologistRow>;
      };
      submissions: {
        Row: SubmissionRow;
        Insert: Partial<SubmissionRow> & { tracking_id: string };
        Update: Partial<SubmissionRow>;
      };
      waitlist_leads: {
        Row: WaitlistLeadRow;
        Insert: Partial<WaitlistLeadRow> & { zip_code: string };
        Update: Partial<WaitlistLeadRow>;
      };
      user_credits: {
        Row: UserCreditRow;
        Insert: Partial<UserCreditRow> & { email: string };
        Update: Partial<UserCreditRow>;
      };
      payment_records: {
        Row: PaymentRecordRow;
        Insert: Partial<PaymentRecordRow> & { payment_intent_id: string };
        Update: Partial<PaymentRecordRow>;
      };
      admin_settings: {
        Row: AdminSettingRow;
        Insert: Partial<AdminSettingRow> & { key: string; value: string };
        Update: Partial<AdminSettingRow>;
      };
    };
  };
}
