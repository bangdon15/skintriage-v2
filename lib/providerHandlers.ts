import type { ApiRequest, ApiResponse } from './httpTypes';
import { getQueryStringParam } from './httpTypes';
import { getSupabaseAdmin, verifyBearerUser } from './supabaseServer';
import { getTrueVaultBlob, getTrueVaultDocument, getTrueVaultEnv } from './truevault';
import { sendResultReadyEmail, sendRetakeRequestedEmail } from './emailService';
import {
  computeBusinessSla,
  normalizeBusinessHours,
  normalizeImpressionTemplates,
  parseLesionCoords
} from './providerConfig';
import { isDemoAccountBlockedNow } from './demoAccounts';
import { syncDemoModeFromDb } from './stripeConfig';

export interface ProviderContext {
  userId: string;
  email: string;
  role: 'dermatologist' | 'practice_admin' | 'admin';
  mustChangePassword: boolean;
  dermId: string | null;
  dermName: string | null;
  organizationId: string | null;
}

function getBearerHeader(req: ApiRequest): string | undefined {
  const raw = req.headers.authorization;
  return Array.isArray(raw) ? raw[0] : raw;
}

function getRequestOrigin(req: ApiRequest): string {
  const originHeader = Array.isArray(req.headers.origin) ? req.headers.origin[0] : req.headers.origin;
  if (originHeader && /^https?:\/\//i.test(originHeader)) {
    return originHeader.replace(/\/+$/, '');
  }
  const forwardedProto = Array.isArray(req.headers['x-forwarded-proto'])
    ? req.headers['x-forwarded-proto'][0]
    : req.headers['x-forwarded-proto'];
  const host = Array.isArray(req.headers['x-forwarded-host'])
    ? req.headers['x-forwarded-host'][0]
    : req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3001';
  const proto = forwardedProto || (String(host).startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export function parseJsonRequestBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body as Record<string, unknown>);
  }
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function normalizePii(doc: Record<string, unknown> | null) {
  if (!doc) return null;
  return {
    firstName: String(doc.first_name ?? doc.firstName ?? ''),
    lastName: String(doc.last_name ?? doc.lastName ?? ''),
    dob: String(doc.dob ?? ''),
    email: String(doc.email ?? ''),
    phone: String(doc.phone ?? ''),
    zip: String(doc.zip_code ?? doc.zip ?? '')
  };
}

const PROVIDER_CTX_TTL_MS = 25_000;
const providerContextCache = new Map<string, { ctx: ProviderContext; expiresAt: number }>();

// Short-lived per-provider blob access grants populated when handleProviderCaseDetail authorizes a case
const BLOB_GRANT_TTL_MS = 10 * 60_000;
const authorizedBlobGrants = new Map<string, number>();

function grantProviderBlobAccess(userId: string, blobIds: string[]) {
  const expiresAt = Date.now() + BLOB_GRANT_TTL_MS;
  for (const bid of blobIds) {
    if (!bid) continue;
    if (authorizedBlobGrants.size > 2000) {
      const oldestKey = authorizedBlobGrants.keys().next().value;
      if (oldestKey) authorizedBlobGrants.delete(oldestKey);
    }
    authorizedBlobGrants.set(`${userId}:${bid}`, expiresAt);
  }
}

function hasProviderBlobGrant(userId: string, blobId: string): boolean {
  const key = `${userId}:${blobId}`;
  const exp = authorizedBlobGrants.get(key);
  if (!exp) return false;
  if (exp <= Date.now()) {
    authorizedBlobGrants.delete(key);
    return false;
  }
  return true;
}

export async function verifyProviderAccess(
  req: ApiRequest,
  res: ApiResponse
): Promise<ProviderContext | null> {
  const authed = await verifyBearerUser(getBearerHeader(req));
  if (!authed) {
    res.status(401).json({ ok: false, error: 'Authentication required' });
    return null;
  }

  await syncDemoModeFromDb();
  if (isDemoAccountBlockedNow(authed.email)) {
    providerContextCache.delete(authed.userId);
    res.status(403).json({
      ok: false,
      error: 'Demo testing accounts are only available while Demo Mode is enabled.'
    });
    return null;
  }

  const cached = providerContextCache.get(authed.userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.ctx;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    res.status(503).json({ ok: false, error: 'Database is not configured' });
    return null;
  }

  const [profileRes, dermRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('role, must_change_password')
      .eq('id', authed.userId)
      .maybeSingle(),
    supabase
      .from('dermatologists')
      .select('id, name, organization_id')
      .eq('user_id', authed.userId)
      .maybeSingle()
  ]);

  const profile = profileRes.data;
  const derm = dermRes.data;
  const role = String(profile?.role || 'patient');
  if (role !== 'dermatologist' && role !== 'practice_admin' && role !== 'admin') {
    res.status(403).json({
      ok: false,
      error: 'Provider or administrator role required to access clinical cases.'
    });
    return null;
  }

  const ctx: ProviderContext = {
    userId: authed.userId,
    email: authed.email || '',
    role: role as ProviderContext['role'],
    mustChangePassword: Boolean(profile?.must_change_password),
    dermId: derm?.id ? String(derm.id) : null,
    dermName: derm?.name ? String(derm.name) : null,
    organizationId: derm?.organization_id ? String(derm.organization_id) : null
  };

  providerContextCache.set(authed.userId, {
    ctx,
    expiresAt: Date.now() + PROVIDER_CTX_TTL_MS
  });

  return ctx;
}

export function canProviderViewRow(
  provider: ProviderContext,
  row: { assigned_derm_id?: string | null }
): boolean {
  if (provider.role === 'admin' || provider.role === 'practice_admin') return true;
  if (!row.assigned_derm_id) return true; // Unassigned intake pool available to claim
  return Boolean(provider.dermId && String(row.assigned_derm_id) === provider.dermId);
}

/**
 * GET /api/provider/queue
 * Returns de-identified clinical queue (ZERO PII in list view).
 */
export async function handleProviderQueue(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const provider = await verifyProviderAccess(req, res);
  if (!provider) return;

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ ok: false, error: 'Database not configured' });

  let submissionsQuery = supabase
    .from('submissions')
    .select(
      'id, tracking_id, user_id, parent_submission_id, parent_tracking_id, is_retake, status, assessment, diagnosis, triage_category, assessment_template_id, assessment_template_version, assessment_template_title, assessment_next_step, clinical_notes, followup_months, followup_due_at, consumer_decision, consumer_decision_at, consumer_decision_notes, consumer_viewed_at, contact_status, gender, age_group, sun_exposure, sunburns, spot_duration, spot_changed, lesion_location, lesion_view, lesion_x, lesion_y, skin_type, mole_count, tanning_bed_use, medical_history, gender_pref, zip_prefix, truevault_blob_ids, assigned_derm_id, assigned_location_id, reviewed_at, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (provider.role === 'dermatologist' && provider.dermId) {
    submissionsQuery = submissionsQuery.or(
      `assigned_derm_id.eq.${provider.dermId},assigned_derm_id.is.null`
    );
  }

  // Run clinician config, platform SLA, and submission queue queries in parallel
  const [dermCfgRes, slaSettingRes, queueRes] = await Promise.all([
    provider.dermId
      ? supabase
          .from('dermatologists')
          .select('id, name, business_hours_schedule, impression_templates, template_version')
          .eq('id', provider.dermId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('admin_settings')
      .select('value')
      .eq('key', 'review_time_limit_bdays')
      .maybeSingle(),
    submissionsQuery
  ]);

  const schedule = normalizeBusinessHours(dermCfgRes.data?.business_hours_schedule);
  const impressionTemplates = normalizeImpressionTemplates(dermCfgRes.data?.impression_templates);
  const templateVersion = Number(dermCfgRes.data?.template_version) || 1;
  const slaBusinessDays = Math.max(1, Number.parseInt(String(slaSettingRes.data?.value || '2'), 10) || 2);

  const { data: rows, error } = queueRes;
  if (error) {
    return res.status(500).json({ ok: false, error: error.message });
  }

  const dermNameMap = new Map<string, string>();
  if (provider.dermId && provider.dermName) {
    dermNameMap.set(provider.dermId, provider.dermName);
  }
  const missingDermIds = Array.from(
    new Set(
      (rows || [])
        .map((r) => r.assigned_derm_id as string | null)
        .filter((v): v is string => Boolean(v) && !dermNameMap.has(String(v)))
    )
  );
  if (missingDermIds.length > 0) {
    const { data: dermRows } = await supabase
      .from('dermatologists')
      .select('id, name')
      .in('id', missingDermIds);
    for (const d of dermRows || []) {
      dermNameMap.set(String(d.id), String(d.name || 'Clinician'));
    }
  }

  const items = (rows || []).map((row) => {
    const createdAt = String(row.created_at || '');
    const status = String(row.status || 'pending');
    const sla = computeBusinessSla(createdAt, schedule, slaBusinessDays);
    const coords = parseLesionCoords(
      row.lesion_location as string | null,
      row.lesion_view as string | null,
      typeof row.lesion_x === 'number' ? row.lesion_x : null,
      typeof row.lesion_y === 'number' ? row.lesion_y : null
    );
    return {
      id: String(row.id),
      trackingId: String(row.tracking_id || ''),
      parentSubmissionId: (row.parent_submission_id as string | null) || null,
      parentTrackingId: (row.parent_tracking_id as string | null) || null,
      isRetake: Boolean(row.is_retake),
      status,
      assessment: (row.assessment as 'suspicious' | 'not_suspicious' | 'retake' | null) || null,
      triageCategory: (row.triage_category as string | null) || null,
      assessmentTemplateTitle: (row.assessment_template_title as string | null) || null,
      assessmentNextStep: (row.assessment_next_step as string | null) || null,
      clinicalNotes: (row.clinical_notes as string | null) || null,
      followupMonths: typeof row.followup_months === 'number' ? row.followup_months : null,
      followupDueAt: (row.followup_due_at as string | null) || null,
      consumerDecision: (row.consumer_decision as string | null) || null,
      consumerDecisionAt: (row.consumer_decision_at as string | null) || null,
      consumerDecisionNotes: (row.consumer_decision_notes as string | null) || null,
      consumerViewedAt: (row.consumer_viewed_at as string | null) || null,
      contactStatus: String(row.contact_status || 'pending'),
      gender: (row.gender as string | null) || null,
      ageGroup: (row.age_group as string | null) || null,
      sunExposure: (row.sun_exposure as string | null) || null,
      sunburns: (row.sunburns as string | null) || null,
      lesionLocation: (row.lesion_location as string | null) || null,
      lesionView: coords.view,
      lesionX: coords.x,
      lesionY: coords.y,
      spotDuration: (row.spot_duration as string | null) || null,
      spotChanged: (row.spot_changed as string | null) || null,
      zipPrefix: (row.zip_prefix as string | null) || null,
      photoCount: Array.isArray(row.truevault_blob_ids) ? row.truevault_blob_ids.length : 0,
      assignedDermId: (row.assigned_derm_id as string | null) || null,
      assignedDermName: row.assigned_derm_id
        ? dermNameMap.get(String(row.assigned_derm_id)) || null
        : null,
      reviewedAt: (row.reviewed_at as string | null) || null,
      createdAt,
      elapsedLabel: sla.elapsedLabel,
      businessDaysElapsed: sla.businessDaysElapsed,
      isOverdue: status !== 'reviewed' && sla.isOverdue
    };
  });

  return res.status(200).json({
    ok: true,
    provider: {
      userId: provider.userId,
      email: provider.email,
      role: provider.role,
      mustChangePassword: provider.mustChangePassword,
      dermId: provider.dermId,
      dermName: provider.dermName,
      organizationId: provider.organizationId,
      impressionTemplates,
      templateVersion,
      slaBusinessDays
    },
    items
  });
}

/**
 * GET /api/provider/case/:trackingId
 * Authorized case inspection: loads de-identified clinical details + full history chain
 * from Supabase and decrypts Patient PII on demand from TrueVault v2.
 */
export async function handleProviderCaseDetail(
  req: ApiRequest,
  res: ApiResponse
): Promise<unknown> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const provider = await verifyProviderAccess(req, res);
  if (!provider) return;

  const rawId = req.params?.trackingId || getQueryStringParam(req.query?.trackingId) || '';
  const trackingId = rawId.trim().toUpperCase();
  if (!trackingId) {
    return res.status(400).json({ ok: false, error: 'Missing trackingId' });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ ok: false, error: 'Database not configured' });

  const { data: row } = await supabase
    .from('submissions')
    .select('*')
    .eq('tracking_id', trackingId)
    .maybeSingle();

  if (!row) {
    return res.status(404).json({ ok: false, error: 'Submission not found' });
  }
  if (!canProviderViewRow(provider, row)) {
    return res.status(403).json({ ok: false, error: 'Case is assigned to another provider' });
  }

  // Run TrueVault PII decryption, prior history lookup, and office policy lookup IN PARALLEL
  const piiPromise =
    row.truevault_document_id && getTrueVaultEnv().configured
      ? getTrueVaultDocument(String(row.truevault_document_id)).catch(() => null)
      : Promise.resolve(null);

  const historyPromise =
    row.user_id || row.parent_submission_id
      ? (() => {
          let historyQuery = supabase
            .from('submissions')
            .select(
              'id, tracking_id, created_at, status, assessment, clinical_notes, lesion_location, is_retake, truevault_blob_ids'
            )
            .neq('id', row.id)
            .order('created_at', { ascending: true })
            .limit(15);
          if (row.user_id) {
            historyQuery = historyQuery.eq('user_id', row.user_id);
          } else if (row.parent_submission_id) {
            historyQuery = historyQuery.eq('id', row.parent_submission_id);
          }
          return historyQuery;
        })()
      : Promise.resolve({ data: null });

  const locationPromise = row.assigned_location_id
    ? supabase
        .from('practice_locations')
        .select('name, appointment_clinician_policy, designated_appointment_clinicians')
        .eq('id', row.assigned_location_id)
        .maybeSingle()
    : provider.organizationId
      ? supabase
          .from('practice_locations')
          .select('name, appointment_clinician_policy, designated_appointment_clinicians')
          .eq('organization_id', provider.organizationId)
          .eq('active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null });

  const [rawDoc, histRes, locRes] = await Promise.all([piiPromise, historyPromise, locationPromise]);

  const patientPii = normalizePii(rawDoc);

  const priorHistory: Array<{
    trackingId: string;
    createdAt: string;
    status: string;
    assessment: string | null;
    clinicalNotes: string | null;
    lesionLocation: string | null;
    isRetake: boolean;
    photoBlobIds: string[];
  }> = [];

  for (const h of histRes?.data || []) {
    priorHistory.push({
      trackingId: String(h.tracking_id || ''),
      createdAt: String(h.created_at || ''),
      status: String(h.status || 'pending'),
      assessment: (h.assessment as string | null) || null,
      clinicalNotes: (h.clinical_notes as string | null) || null,
      lesionLocation: (h.lesion_location as string | null) || null,
      isRetake: Boolean(h.is_retake),
      photoBlobIds: Array.isArray(h.truevault_blob_ids) ? (h.truevault_blob_ids as string[]) : []
    });
  }

  const loc = locRes?.data;
  const locationName = loc ? String(loc.name || 'Main office') : 'Main office';
  const appointmentPolicy = loc
    ? String(loc.appointment_clinician_policy || 'different_allowed')
    : 'different_allowed';
  const designatedClinicians = loc
    ? (loc.designated_appointment_clinicians as string | null) || null
    : null;

  const photoBlobIds = Array.isArray(row.truevault_blob_ids)
    ? (row.truevault_blob_ids as string[])
    : [];

  // Grant fast authorized blob access for this case + prior history so photo fetches skip extra DB round-trips
  grantProviderBlobAccess(provider.userId, [
    ...photoBlobIds,
    ...priorHistory.flatMap((h) => h.photoBlobIds)
  ]);

  const officeNotice =
    appointmentPolicy === 'same_reviewer_only'
      ? `${locationName}: follow-up appointments must be scheduled with the reviewing clinician.`
      : designatedClinicians
        ? `${locationName}: appointments are scheduled with ${designatedClinicians}.`
        : `${locationName}: appointments can be with any licensed healthcare professional.`;

  const coords = parseLesionCoords(
    row.lesion_location as string | null,
    row.lesion_view as string | null,
    typeof row.lesion_x === 'number' ? row.lesion_x : null,
    typeof row.lesion_y === 'number' ? row.lesion_y : null
  );

  return res.status(200).json({
    ok: true,
    submission: {
      id: String(row.id),
      trackingId: String(row.tracking_id || ''),
      parentTrackingId: (row.parent_tracking_id as string | null) || null,
      isRetake: Boolean(row.is_retake),
      status: String(row.status || 'pending'),
      assessment: (row.assessment as 'suspicious' | 'not_suspicious' | 'retake' | null) || null,
      triageCategory: (row.triage_category as string | null) || null,
      assessmentTemplateId: (row.assessment_template_id as string | null) || null,
      assessmentTemplateVersion:
        typeof row.assessment_template_version === 'number' ? row.assessment_template_version : null,
      assessmentTemplateTitle: (row.assessment_template_title as string | null) || null,
      assessmentNextStep: (row.assessment_next_step as string | null) || null,
      clinicalNotes: (row.clinical_notes as string | null) || null,
      followupMonths: typeof row.followup_months === 'number' ? row.followup_months : null,
      followupDueAt: (row.followup_due_at as string | null) || null,
      consumerDecision: (row.consumer_decision as string | null) || null,
      consumerDecisionAt: (row.consumer_decision_at as string | null) || null,
      consumerDecisionNotes: (row.consumer_decision_notes as string | null) || null,
      consumerViewedAt: (row.consumer_viewed_at as string | null) || null,
      contactStatus: String(row.contact_status || 'pending'),
      gender: (row.gender as string | null) || null,
      ageGroup: (row.age_group as string | null) || null,
      sunExposure: (row.sun_exposure as string | null) || null,
      sunburns: (row.sunburns as string | null) || null,
      spotDuration: (row.spot_duration as string | null) || null,
      spotChanged: (row.spot_changed as string | null) || null,
      lesionLocation: (row.lesion_location as string | null) || null,
      lesionView: coords.view,
      lesionX: coords.x,
      lesionY: coords.y,
      skinType: (row.skin_type as string | null) || null,
      moleCount: (row.mole_count as string | null) || null,
      tanningBedUse: (row.tanning_bed_use as string | null) || null,
      medicalHistory: (row.medical_history as Record<string, boolean> | null) || {},
      genderPref: (row.gender_pref as string | null) || null,
      zipPrefix: (row.zip_prefix as string | null) || null,
      assignedDermId: (row.assigned_derm_id as string | null) || null,
      reviewedAt: (row.reviewed_at as string | null) || null,
      createdAt: String(row.created_at || ''),
      officeNotice
    },
    patientPii,
    photoBlobIds,
    priorHistory
  });
}

/**
 * GET /api/provider/blob/:blobId
 * Authorized encrypted skin photo proxy from TrueVault v2 -> provider browser.
 */
export async function handleProviderBlob(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const provider = await verifyProviderAccess(req, res);
  if (!provider) return;

  const blobId = (req.params?.blobId || getQueryStringParam(req.query?.blobId) || '').trim();
  if (!blobId) {
    return res.status(400).json({ ok: false, error: 'Missing blobId' });
  }

  // Fast path: already verified when handleProviderCaseDetail authorized this case for this provider
  if (!hasProviderBlobGrant(provider.userId, blobId)) {
    const supabase = getSupabaseAdmin();
    if (!supabase) return res.status(503).json({ ok: false, error: 'Database not configured' });

    const { data: matchedRows } = await supabase
      .from('submissions')
      .select('id, assigned_derm_id')
      .contains('truevault_blob_ids', [blobId])
      .limit(1);

    const sub = matchedRows?.[0];
    if (!sub) {
      return res.status(404).json({ ok: false, error: 'Photo blob not found' });
    }
    if (!canProviderViewRow(provider, sub)) {
      return res.status(403).json({ ok: false, error: 'Not authorized for this photo' });
    }
    grantProviderBlobAccess(provider.userId, [blobId]);
  }

  const blob = await getTrueVaultBlob(blobId);
  if (!blob) {
    return res.status(404).json({ ok: false, error: 'Unable to retrieve encrypted photo from TrueVault' });
  }

  res.setHeader('Content-Type', blob.contentType);
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  const responder = res.status(200);
  if (responder.send) {
    return responder.send(blob.buffer);
  }
  return responder.json({ ok: true, size: blob.buffer.length });
}

/**
 * POST /api/provider/assess
 * Barry's exact 3 Assessment Outcomes (NOT diagnosis):
 *   1. "suspicious"     -> Prompt in-person evaluation recommended
 *   2. "not_suspicious" -> Not suspicious at this time + 3–6 month follow-up to same provider
 *   3. "retake"         -> Image unreadable -> free retake (0 credits)
 * Automatically dispatches the exact HIPAA-safe branded email notification.
 */
export async function handleProviderAssess(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const provider = await verifyProviderAccess(req, res);
  if (!provider) return;

  const body = await parseJsonRequestBody(req);
  const trackingId =
    typeof body.trackingId === 'string' ? body.trackingId.trim().toUpperCase() : '';
  const assessment = typeof body.assessment === 'string' ? body.assessment.trim() : '';
  const clinicalNotes =
    typeof body.clinicalNotes === 'string' ? body.clinicalNotes.trim().slice(0, 2000) : '';
  const templateId =
    typeof body.templateId === 'string' && body.templateId.trim() ? body.templateId.trim().slice(0, 80) : null;
  const templateTitle =
    typeof body.templateTitle === 'string' && body.templateTitle.trim()
      ? body.templateTitle.trim().slice(0, 280)
      : null;
  const templateNextStep =
    typeof body.templateNextStep === 'string' && body.templateNextStep.trim()
      ? body.templateNextStep.trim().slice(0, 280)
      : null;
  const templateVersion =
    typeof body.templateVersion === 'number' && Number.isFinite(body.templateVersion)
      ? Math.max(1, Math.floor(body.templateVersion))
      : null;
  const rawFollowupMonths =
    typeof body.followupMonths === 'number'
      ? body.followupMonths
      : Number.parseInt(String(body.followupMonths || ''), 10);
  const skipEmail = Boolean(body.skipEmail);

  if (!trackingId) {
    return res.status(400).json({ ok: false, error: 'trackingId is required' });
  }
  if (!['suspicious', 'not_suspicious', 'retake'].includes(assessment)) {
    return res.status(400).json({
      ok: false,
      error: 'assessment must be "suspicious", "not_suspicious", or "retake"'
    });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ ok: false, error: 'Database not configured' });

  const { data: row } = await supabase
    .from('submissions')
    .select('id, user_id, assigned_derm_id, truevault_document_id')
    .eq('tracking_id', trackingId)
    .maybeSingle();

  if (!row) {
    return res.status(404).json({ ok: false, error: 'Submission not found' });
  }
  if (!canProviderViewRow(provider, row)) {
    return res.status(403).json({ ok: false, error: 'Case is assigned to another provider' });
  }

  const now = new Date();
  const nowIso = now.toISOString();
  let status: 'reviewed' | 'do_over' = 'reviewed';
  let diagnosis: 'suspicious' | 'non_suspicious' | null = null;
  let triageCategory = '';
  let followupMonths: number | null = null;
  let followupDueAt: string | null = null;
  let defaultNotes = '';

  if (assessment === 'suspicious') {
    status = 'reviewed';
    diagnosis = 'suspicious';
    triageCategory = 'Suspicious — Prompt In-Person Evaluation Recommended';
    defaultNotes =
      'Based on the submitted photographs, your reviewing healthcare professional recommends prompt in-person evaluation by a dermatologist or qualified provider. This assessment is not a definitive medical diagnosis.';
  } else if (assessment === 'not_suspicious') {
    status = 'reviewed';
    diagnosis = 'non_suspicious';
    triageCategory = 'Not Suspicious at This Time';
    followupMonths = [3, 4, 5, 6].includes(rawFollowupMonths) ? rawFollowupMonths : 3;
    const due = new Date(now);
    due.setMonth(due.getMonth() + followupMonths);
    followupDueAt = due.toISOString();
    defaultNotes = `At this time, the submitted skin area does not appear of immediate concern. Please monitor the spot and submit a new photo in ${followupMonths} months back to your reviewing provider to check for any changes.`;
  } else {
    status = 'do_over';
    diagnosis = null;
    triageCategory = 'Photo Retake Requested (Free — 0 Credits)';
    defaultNotes =
      'One or more submitted images could not be clearly evaluated due to focus or lighting. Please submit a free retake (uses 0 credits) in bright, clear lighting.';
  }

  const updatePayload: Record<string, unknown> = {
    status,
    assessment,
    diagnosis,
    triage_category: templateTitle || triageCategory,
    assessment_template_id: assessment === 'retake' ? null : templateId,
    assessment_template_version: assessment === 'retake' ? null : templateVersion,
    assessment_template_title: assessment === 'retake' ? null : templateTitle || triageCategory,
    assessment_next_step: assessment === 'retake' ? null : templateNextStep,
    clinical_notes: clinicalNotes || defaultNotes,
    followup_months: followupMonths,
    followup_due_at: followupDueAt,
    reviewed_at: nowIso,
    updated_at: nowIso
  };

  if (!row.assigned_derm_id && provider.dermId) {
    updatePayload.assigned_derm_id = provider.dermId;
  }

  const { error: updErr } = await supabase
    .from('submissions')
    .update(updatePayload)
    .eq('id', row.id);

  if (updErr) {
    return res.status(500).json({ ok: false, error: updErr.message });
  }

  // Resolve patient email server-side (TrueVault PII first, then Supabase Auth) and notify via HIPAA-safe email
  let emailNotification: { sent: boolean; provider: string; subject?: string } | null = null;
  if (!skipEmail) {
    let patientEmail = '';
    if (row.truevault_document_id && getTrueVaultEnv().configured) {
      const pii = normalizePii(await getTrueVaultDocument(String(row.truevault_document_id)));
      if (pii?.email) patientEmail = pii.email;
    }
    if (!patientEmail && row.user_id) {
      const { data: u } = await supabase.auth.admin.getUserById(String(row.user_id));
      if (u?.user?.email) patientEmail = u.user.email;
    }

    if (patientEmail) {
      const origin = getRequestOrigin(req);
      const resMail =
        assessment === 'retake'
          ? await sendRetakeRequestedEmail({ to: patientEmail, baseUrl: origin })
          : await sendResultReadyEmail({ to: patientEmail, baseUrl: origin });
      emailNotification = {
        sent: resMail.sent,
        provider: resMail.provider,
        subject: resMail.subject
      };
    }
  }

  return res.status(200).json({
    ok: true,
    trackingId,
    status,
    assessment,
    triageCategory,
    followupMonths,
    followupDueAt,
    emailNotification
  });
}

/**
 * POST /api/provider/contact-status
 * Tracks whether consumer has been reached or requires a certified letter (CONSUMERS.docx legal proof).
 */
export async function handleProviderContactStatus(
  req: ApiRequest,
  res: ApiResponse
): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const provider = await verifyProviderAccess(req, res);
  if (!provider) return;

  const body = await parseJsonRequestBody(req);
  const trackingId =
    typeof body.trackingId === 'string' ? body.trackingId.trim().toUpperCase() : '';
  const contactStatus = typeof body.contactStatus === 'string' ? body.contactStatus.trim() : '';

  if (!trackingId || !['pending', 'reached', 'unreachable_certified_letter'].includes(contactStatus)) {
    return res.status(400).json({ ok: false, error: 'Valid trackingId and contactStatus required' });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ ok: false, error: 'Database not configured' });

  const { data: row } = await supabase
    .from('submissions')
    .select('id, assigned_derm_id')
    .eq('tracking_id', trackingId)
    .maybeSingle();

  if (!row) {
    return res.status(404).json({ ok: false, error: 'Submission not found' });
  }
  if (!canProviderViewRow(provider, row)) {
    return res.status(403).json({ ok: false, error: 'Case is assigned to another provider' });
  }

  await supabase
    .from('submissions')
    .update({
      contact_status: contactStatus,
      updated_at: new Date().toISOString()
    })
    .eq('id', row.id);

  return res.status(200).json({ ok: true, trackingId, contactStatus });
}
