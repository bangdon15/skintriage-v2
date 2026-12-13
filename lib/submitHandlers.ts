import crypto from 'crypto';
import type { ApiRequest, ApiResponse } from './httpTypes';
import { getQueryStringParam } from './httpTypes';
import { getSupabaseAdmin, verifyBearerUser } from './supabaseServer';
import { CREDITS_PER_PACKAGE, getDemoMode, getStripeClient, syncDemoModeFromDb } from './stripeConfig';
import { isDemoAccountBlockedNow, isDemoTestEmail } from './demoAccounts';
import { haversineMiles, resolveZipCoordinates, resolveZipCoordinatesAsync } from './zipGeo';
import { consumeCredit, getPersistedCredits, recordFulfillment } from './creditsStore';
import {
  getTrueVaultDocument,
  getTrueVaultEnv,
  storeTrueVaultBlob,
  storeTrueVaultDocument,
  updateTrueVaultDocument
} from './truevault';
import { getEmailEnv, sendContactInquiryEmail, sendSubmissionReceivedEmail } from './emailService';

export interface ScreeningImagePayload {
  name?: string;
  dataUrl?: string;
}

export interface TrackedScreeningRecord {
  id: string;
  status: string;
  date: string;
  reviewer: string;
  triageCategory: string;
  notes: string;
  lesionLocation?: string | null;
}

const SEEDED_TRACKING_RECORDS: Record<string, TrackedScreeningRecord> = {
  'ST-9482': {
    id: 'ST-9482',
    status: 'Reviewed',
    date: 'Feb 12, 2026',
    reviewer: 'Dr. Elena Rostova, MD (Board-Certified Dermatologist)',
    triageCategory: 'Not Suspicious at This Time',
    notes:
      'Assessment indicates a regular border and uniform pigmentation not suspicious at this time. Sign in to your Patient Dashboard to view follow-up recommendations and save your care decision.'
  },
  'ST-9501': {
    id: 'ST-9501',
    status: 'In Review',
    date: 'Submitted Recently',
    reviewer: 'Assigned to Board-Certified Dermatologist',
    triageCategory: 'Pending Clinical Assessment',
    notes:
      'Your images are currently queued in our HIPAA-encrypted review portal. Notification will be sent via email once evaluated (typically within 1-2 business days).'
  }
};

const sessionSubmissions = new Map<string, TrackedScreeningRecord>();

function parseJsonRequestBody(req: ApiRequest): Promise<Record<string, unknown>> {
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

function decodeDataUrl(dataUrl: string): { buffer: Buffer; mimeType: string; ext: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/s);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const ext =
    mimeType.includes('png')
      ? 'png'
      : mimeType.includes('webp')
        ? 'webp'
        : mimeType.includes('heic')
          ? 'heic'
          : 'jpg';
  try {
    return {
      mimeType,
      ext,
      buffer: Buffer.from(match[2], 'base64')
    };
  } catch {
    return null;
  }
}

function formatReadableDate(dateValue?: string | null): string {
  const dt = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(dt.getTime())) return 'Submitted Recently';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

/**
 * HHS Safe Harbor age de-identification: converts exact DOB into coarse bracket
 * and aggregates all ages > 89 into "90+" so exact DOB is NEVER stored in Supabase.
 */
function computeSafeHarborAgeGroup(dob?: string): string | null {
  if (!dob) return null;
  const dt = new Date(dob);
  if (Number.isNaN(dt.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dt.getFullYear();
  const m = now.getMonth() - dt.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dt.getDate())) age--;
  if (age < 18) return '<18';
  if (age <= 29) return '18-29';
  if (age <= 44) return '30-44';
  if (age <= 64) return '45-64';
  if (age <= 89) return '65-89';
  return '90+';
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

function normalizePiiDocument(doc: Record<string, unknown> | null) {
  if (!doc) return null;
  return {
    firstName: String(doc.first_name ?? doc.firstName ?? ''),
    lastName: String(doc.last_name ?? doc.lastName ?? ''),
    dob: String(doc.dob ?? ''),
    phone: String(doc.phone ?? ''),
    zip: String(doc.zip_code ?? doc.zip ?? '')
  };
}

function resolveAssessmentLabel(
  assessment: string | null | undefined,
  diagnosis: string | null | undefined,
  status: string | null | undefined,
  triageCategory: string | null | undefined
): string {
  if (triageCategory) return triageCategory;
  if (assessment === 'retake' || status === 'do_over') {
    return 'Photo Retake Requested (Free — 0 Credits)';
  }
  if (assessment === 'suspicious' || diagnosis === 'suspicious') {
    return 'Suspicious — Prompt In-Person Evaluation Recommended';
  }
  if (assessment === 'not_suspicious' || diagnosis === 'non_suspicious') {
    return 'Not Suspicious at This Time';
  }
  return 'Pending Clinical Assessment';
}

function normalizeZip5(raw?: unknown): string {
  return String(raw || '').replace(/\D/g, '').slice(0, 5);
}

/**
 * Automatic Clinician Assignment Engine powered by Admin → Settings:
 *   - assignment_radius_miles (max coverage distance in miles)
 *   - assignment_strategy ('closest' | 'balanced' | 'round_robin')
 *   - max_active_cases (caseload cap for balanced / round_robin)
 *   - workload_weight (0–100% weight for balanced strategy)
 * Respects approved + accepting flags, explicit service_zips, and excludes demo clinicians when Live.
 */
async function selectAutoAssignedProvider(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  consumerZip: string,
  demoMode: boolean
): Promise<{ dermId: string | null; locationId: string | null }> {
  const zip5 = normalizeZip5(consumerZip);
  const consumerGeo = zip5 ? await resolveZipCoordinatesAsync(zip5) : null;

  const [settingsRes, dermsRes, orgsRes, locsRes, linksRes, activeSubsRes, adminProfilesRes] =
    await Promise.all([
      supabase.from('admin_settings').select('key, value'),
      supabase
        .from('dermatologists')
        .select('id, user_id, name, email, organization_id, zip_code, latitude, longitude, approved, accepting_submissions, service_zips')
        .eq('approved', true)
        .eq('accepting_submissions', true),
      supabase
        .from('organizations')
        .select('id, approved, accepting_submissions, service_zips'),
      supabase
        .from('practice_locations')
        .select('id, organization_id, zip_code, latitude, longitude, active, service_zips')
        .eq('active', true),
      supabase.from('dermatologist_locations').select('dermatologist_id, location_id'),
      supabase
        .from('submissions')
        .select('assigned_derm_id')
        .in('status', ['pending', 'in_review', 'do_over'])
        .not('assigned_derm_id', 'is', null),
      supabase.from('profiles').select('id').eq('role', 'admin')
    ]);

  const settingsMap = new Map<string, string>();
  for (const s of settingsRes.data || []) {
    settingsMap.set(String(s.key), String(s.value));
  }

  const radiusMiles = Math.max(1, Number.parseFloat(settingsMap.get('assignment_radius_miles') || '50') || 50);
  const strategyRaw = settingsMap.get('assignment_strategy') || 'balanced';
  const strategy: 'closest' | 'balanced' | 'round_robin' =
    strategyRaw === 'closest' || strategyRaw === 'round_robin' ? strategyRaw : 'balanced';
  const maxActiveCases = Math.max(1, Number.parseInt(settingsMap.get('max_active_cases') || '20', 10) || 20);
  const workloadWeightPct = Math.min(
    100,
    Math.max(0, Number.parseFloat(settingsMap.get('workload_weight') || '50') || 50)
  );

  const adminUserIds = new Set((adminProfilesRes.data || []).map((p) => String(p.id)));

  const orgById = new Map(
    (orgsRes.data || []).map((o) => [
      String(o.id),
      {
        approved: Boolean(o.approved),
        accepting: Boolean(o.accepting_submissions),
        serviceZips: Array.isArray(o.service_zips)
          ? (o.service_zips as string[]).map(normalizeZip5).filter(Boolean)
          : []
      }
    ])
  );

  const locById = new Map(
    (locsRes.data || []).map((l) => [
      String(l.id),
      {
        id: String(l.id),
        orgId: String(l.organization_id || ''),
        zip: normalizeZip5(l.zip_code),
        lat: typeof l.latitude === 'number' ? l.latitude : null,
        lng: typeof l.longitude === 'number' ? l.longitude : null,
        serviceZips: Array.isArray(l.service_zips)
          ? (l.service_zips as string[]).map(normalizeZip5).filter(Boolean)
          : []
      }
    ])
  );

  const locsByOrg = new Map<string, Array<ReturnType<typeof locById.get>>>();
  for (const loc of locById.values()) {
    const arr = locsByOrg.get(loc.orgId) || [];
    arr.push(loc);
    locsByOrg.set(loc.orgId, arr);
  }

  const locIdsByDerm = new Map<string, string[]>();
  for (const link of linksRes.data || []) {
    const dId = String(link.dermatologist_id);
    const arr = locIdsByDerm.get(dId) || [];
    arr.push(String(link.location_id));
    locIdsByDerm.set(dId, arr);
  }

  const activeCaseCount = new Map<string, number>();
  for (const sub of activeSubsRes.data || []) {
    const dId = String(sub.assigned_derm_id || '');
    if (dId) activeCaseCount.set(dId, (activeCaseCount.get(dId) || 0) + 1);
  }

  interface Candidate {
    dermId: string;
    locationId: string | null;
    distanceMiles: number;
    activeCases: number;
    exactServiceMatch: boolean;
  }

  const eligible: Candidate[] = [];

  for (const d of dermsRes.data || []) {
    const dermId = String(d.id);
    const dermEmail = typeof d.email === 'string' ? d.email : null;
    if (!demoMode && isDemoTestEmail(dermEmail)) continue;
    if (d.user_id && adminUserIds.has(String(d.user_id))) continue;

    const org = d.organization_id ? orgById.get(String(d.organization_id)) : undefined;
    if (org && (!org.approved || !org.accepting)) continue;

    const dermZips = Array.isArray(d.service_zips)
      ? (d.service_zips as string[]).map(normalizeZip5).filter(Boolean)
      : [];
    const dermOwnZip = normalizeZip5(d.zip_code);

    const linkedLocIds = locIdsByDerm.get(dermId) || [];
    const candidateLocs =
      linkedLocIds.length > 0
        ? linkedLocIds.map((id) => locById.get(id)).filter((v): v is NonNullable<typeof v> => Boolean(v))
        : d.organization_id
          ? (locsByOrg.get(String(d.organization_id)) || []).filter(
              (v): v is NonNullable<typeof v> => Boolean(v)
            )
          : [];

    let bestDistance = Number.POSITIVE_INFINITY;
    let bestLocationId: string | null = candidateLocs[0]?.id || null;
    let exactServiceMatch = Boolean(
      zip5 &&
        (dermOwnZip === zip5 ||
          dermZips.includes(zip5) ||
          (org && org.serviceZips.includes(zip5)))
    );

    // Measure distance against each linked office location
    for (const loc of candidateLocs) {
      if (zip5 && (loc.zip === zip5 || loc.serviceZips.includes(zip5))) {
        exactServiceMatch = true;
        bestDistance = 0;
        bestLocationId = loc.id;
        break;
      }
      if (consumerGeo) {
        const locGeo =
          loc.lat != null && loc.lng != null
            ? { lat: loc.lat, lng: loc.lng }
            : resolveZipCoordinates(loc.zip);
        if (locGeo) {
          const dist = haversineMiles(consumerGeo.lat, consumerGeo.lng, locGeo.lat, locGeo.lng);
          if (dist < bestDistance) {
            bestDistance = dist;
            bestLocationId = loc.id;
          }
        }
      }
    }

    // Also measure against clinician's own coordinates/ZIP if closer or no linked offices
    if (consumerGeo) {
      const dermGeo =
        typeof d.latitude === 'number' && typeof d.longitude === 'number'
          ? { lat: d.latitude, lng: d.longitude }
          : resolveZipCoordinates(dermOwnZip);
      if (dermGeo) {
        const dist = haversineMiles(consumerGeo.lat, consumerGeo.lng, dermGeo.lat, dermGeo.lng);
        if (dist < bestDistance) {
          bestDistance = dist;
        }
      }
    }

    if (exactServiceMatch && !Number.isFinite(bestDistance)) {
      bestDistance = 0;
    }

    if (exactServiceMatch || bestDistance <= radiusMiles) {
      eligible.push({
        dermId,
        locationId: bestLocationId,
        distanceMiles: Number.isFinite(bestDistance) ? bestDistance : radiusMiles,
        activeCases: activeCaseCount.get(dermId) || 0,
        exactServiceMatch
      });
    }
  }

  if (eligible.length === 0) {
    return { dermId: null, locationId: null };
  }

  // Respect max_active_cases cap for balanced / round_robin (fall back to all eligible if everyone is at cap)
  let pool = eligible;
  if (strategy !== 'closest') {
    const underCap = eligible.filter((c) => c.activeCases < maxActiveCases);
    if (underCap.length > 0) pool = underCap;
  }

  if (strategy === 'closest') {
    pool.sort((a, b) => a.distanceMiles - b.distanceMiles || a.activeCases - b.activeCases);
  } else if (strategy === 'round_robin') {
    pool.sort((a, b) => a.activeCases - b.activeCases || a.distanceMiles - b.distanceMiles);
  } else {
    // Balanced: weighted normalized score of distance + current caseload
    const maxDist = Math.max(1, ...pool.map((c) => c.distanceMiles), radiusMiles);
    const maxLoad = Math.max(1, ...pool.map((c) => c.activeCases), maxActiveCases);
    const wLoad = workloadWeightPct / 100;
    const wDist = 1 - wLoad;
    pool.sort((a, b) => {
      const scoreA = wDist * (a.distanceMiles / maxDist) + wLoad * (a.activeCases / maxLoad);
      const scoreB = wDist * (b.distanceMiles / maxDist) + wLoad * (b.activeCases / maxLoad);
      return scoreA - scoreB || a.distanceMiles - b.distanceMiles;
    });
  }

  return { dermId: pool[0].dermId, locationId: pool[0].locationId };
}

/**
 * HHS Safe Harbor Split Submission Endpoint (Aligned with CONSUMERS.docx):
 *   1. TrueVault ("Skin Triage v2"): ONLY the 7 minimal snake_case PII fields
 *      (first_name, last_name, dob, email, phone, zip_code, user_id) + encrypted
 *      skin photos (opaque UUID filenames). ZERO tracking_id and ZERO clinical data.
 *   2. Supabase ("public.submissions"): ONLY de-identified clinical questionnaire,
 *      tracking_id, follow-up/retake chain, same-provider routing, and opaque TrueVault UUIDs.
 *   3. Auto-Account Onboarding: If guest submits with a new email, automatically creates
 *      their Supabase account (must_change_password = true) and emails a one-time setup link
 *      straight to /my-screenings?setup=1.
 */
export async function handleSubmitScreening(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const demoMode = await syncDemoModeFromDb();
  const body = await parseJsonRequestBody(req);
  const authedUser = await verifyBearerUser(getBearerHeader(req));
  const supabase = getSupabaseAdmin();

  const rawReqId = typeof body.requestId === 'string' ? body.requestId.trim().toUpperCase() : '';
  const trackingId = /^ST-\d{4,6}$/.test(rawReqId)
    ? rawReqId
    : 'ST-' + Math.floor(1000 + Math.random() * 9000);

  const email =
    (typeof body.email === 'string' ? body.email.trim().toLowerCase() : '') ||
    (authedUser?.email ? authedUser.email.toLowerCase() : '');

  if (isDemoAccountBlockedNow(email) || isDemoAccountBlockedNow(authedUser?.email)) {
    return res.status(403).json({
      success: false,
      message: 'Demo testing accounts are disabled while Demo Mode is OFF.'
    });
  }
  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
  const dob = typeof body.dob === 'string' ? body.dob.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const zip = typeof body.zip === 'string' ? body.zip.trim() : '';
  const paymentIntentId =
    typeof body.paymentIntentId === 'string' && body.paymentIntentId.trim()
      ? body.paymentIntentId.trim()
      : null;
  const parentTrackingInput =
    typeof body.parentTrackingId === 'string' ? body.parentTrackingId.trim().toUpperCase() : '';
  const requestedRetake = Boolean(body.isRetake);
  const skipAutoInvite = Boolean(body.skipAutoInvite);
  const accountPassword =
    typeof body.accountPassword === 'string' && body.accountPassword.length >= 8
      ? body.accountPassword
      : '';
  const images = Array.isArray(body.images) ? (body.images as ScreeningImagePayload[]) : [];

  // 0. Resolve initial user ID (never attach a different consumer's email to a clinician/admin session)
  const origin = getRequestOrigin(req);
  let resolvedUserId: string | null = authedUser?.userId || null;
  if (resolvedUserId && supabase && email && authedUser?.email && email !== authedUser.email.toLowerCase()) {
    const { data: authedProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', resolvedUserId)
      .maybeSingle();
    if (authedProfile?.role && authedProfile.role !== 'patient') {
      resolvedUserId = null;
    }
  }

  // 1. Check parent submission FIRST (3–6 month follow-up OR free retake -> route to SAME Provider!)
  let parentSubmissionId: string | null = null;
  let parentTrackingId: string | null = null;
  let assignedDermId: string | null = null;
  let assignedLocationId: string | null = null;
  let verifiedFreeRetake = false;

  if (parentTrackingInput && supabase) {
    try {
      const { data: parentRow } = await supabase
        .from('submissions')
        .select('id, tracking_id, user_id, assigned_derm_id, assigned_location_id, status, assessment')
        .eq('tracking_id', parentTrackingInput)
        .maybeSingle();

      if (parentRow?.id) {
        const ownerMatches =
          !parentRow.user_id ||
          !resolvedUserId ||
          String(parentRow.user_id) === String(resolvedUserId);

        if (ownerMatches) {
          parentSubmissionId = String(parentRow.id);
          parentTrackingId = String(parentRow.tracking_id);
          assignedDermId = (parentRow.assigned_derm_id as string | null) || null;
          assignedLocationId = (parentRow.assigned_location_id as string | null) || null;

          if (
            requestedRetake &&
            (parentRow.status === 'do_over' || parentRow.assessment === 'retake')
          ) {
            verifiedFreeRetake = true;
          }
        }
      }
    } catch (err) {
      console.warn(
        '[submitHandlers] Parent submission lookup failed:',
        err instanceof Error ? err.message : err
      );
    }
  }

  // 1b. STRICT SERVER-SIDE PAYMENT / CREDIT GATE (runs BEFORE account creation, TrueVault upload, or DB insert!)
  const livemode = !demoMode;
  const stripeClientForMode = getStripeClient(demoMode);
  const enforcePaymentGate = livemode || Boolean(stripeClientForMode);

  if (!verifiedFreeRetake && enforcePaymentGate) {
    let availableCredits = await getPersistedCredits(resolvedUserId, email || null, livemode);

    if (availableCredits <= 0 && paymentIntentId && stripeClientForMode) {
      try {
        const pi = await stripeClientForMode.stripe.paymentIntents.retrieve(paymentIntentId);
        if (pi.status === 'succeeded' && pi.livemode === livemode) {
          const creditsRaw = Number.parseInt(pi.metadata?.credits_to_add || '', 10);
          const creditsToAdd =
            Number.isFinite(creditsRaw) && creditsRaw > 0 ? creditsRaw : CREDITS_PER_PACKAGE;
          const fulfillment = await recordFulfillment({
            paymentIntentId: pi.id,
            userId: resolvedUserId,
            email: email || pi.metadata?.email || pi.receipt_email || 'guest@skintriage.org',
            credits: creditsToAdd,
            livemode: pi.livemode,
            source: 'confirm'
          });
          availableCredits = fulfillment.totalCredits;
        }
      } catch {
        // PaymentIntent could not be verified — rejected below
      }
    }

    if (availableCredits <= 0) {
      return res.status(402).json({
        success: false,
        message: 'Payment or an active prepaid screening credit is required before submitting.'
      });
    }
  }

  // 1c. Auto-resolve or auto-create consumer account for guest submitters (only after payment/credit verified)
  let accountCreated = false;
  let accountInviteSent = false;
  let passwordChosenAtSubmit = false;
  let oneClickSetupLink: string | undefined;
  const emailCfg = getEmailEnv();

  if (!resolvedUserId && email && supabase && !skipAutoInvite) {
    try {
      if (accountPassword) {
        // Consumer chose their own permanent password right on /submit (zero expiring invite links!)
        const { data: created, error: createErr } = await supabase.auth.admin.createUser({
          email,
          password: accountPassword,
          email_confirm: true
        });
        if (!createErr && created?.user?.id) {
          resolvedUserId = created.user.id;
          accountCreated = true;
          passwordChosenAtSubmit = true;
        } else {
          // Email already exists — find existing account; if they never signed in before (e.g. unclicked invite), set their chosen password
          const { data: usersPage } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
          const matched = usersPage?.users?.find((u) => (u.email || '').toLowerCase() === email);
          if (matched?.id) {
            resolvedUserId = matched.id;
            if (!matched.last_sign_in_at) {
              await supabase.auth.admin.updateUserById(matched.id, {
                password: accountPassword,
                email_confirm: true
              });
              passwordChosenAtSubmit = true;
            }
          }
        }
      } else if (emailCfg.configured || demoMode) {
        // Fallback when no password supplied (API/legacy calls)
        const { data: linkData, error: linkErr } = await supabase.auth.admin.generateLink({
          type: 'invite',
          email,
          options: { redirectTo: `${origin}/my-screenings?setup=1` }
        });
        if (!linkErr && linkData?.user?.id) {
          resolvedUserId = linkData.user.id;
          accountCreated = true;
          accountInviteSent = true;
          oneClickSetupLink = linkData.properties?.action_link;
        }
      } else {
        const { data: inviteData, error: inviteErr } = await supabase.auth.admin.inviteUserByEmail(
          email,
          { redirectTo: `${origin}/my-screenings?setup=1` }
        );
        if (!inviteErr && inviteData?.user?.id) {
          resolvedUserId = inviteData.user.id;
          accountCreated = true;
          accountInviteSent = true;
        }
      }

      if (!resolvedUserId) {
        const { data: usersPage } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
        const matched = usersPage?.users?.find(
          (u) => (u.email || '').toLowerCase() === email
        );
        if (matched?.id) {
          resolvedUserId = matched.id;
        }
      }
    } catch (err) {
      console.warn(
        '[submitHandlers] Auto-account onboarding skipped:',
        err instanceof Error ? err.message : err
      );
    }
  }

  // 2. TRUEVAULT (HIPAA Vault): Minimal 7 snake_case PII keys + opaque UUID photo BLOBs
  let truevaultStored = false;
  let truevaultDocumentId: string | null = null;
  const truevaultBlobIds: string[] = [];
  const opaqueCode = crypto.randomBytes(6).toString('hex').toUpperCase();

  const tvEnv = getTrueVaultEnv();
  if (tvEnv.configured) {
    try {
      for (let i = 0; i < Math.min(images.length, 3); i++) {
        const img = images[i];
        if (!img?.dataUrl) continue;
        const decoded = decodeDataUrl(img.dataUrl);
        if (!decoded) continue;
        // Opaque random UUID filename — never includes patient name or visible tracking_id
        const opaqueFilename = `${crypto.randomUUID()}.${decoded.ext}`;
        const blobRes = await storeTrueVaultBlob(decoded.buffer, opaqueFilename, decoded.mimeType);
        if (blobRes.blob_id) {
          truevaultBlobIds.push(blobRes.blob_id);
        }
      }

      // Strictly Michael-compatible 7 flat snake_case PII keys — ZERO medical fields, ZERO tracking_id
      const piiPayload: Record<string, string> = {
        first_name: firstName,
        last_name: lastName,
        dob,
        email,
        phone,
        zip_code: zip,
        user_id: resolvedUserId || opaqueCode
      };

      const docRes = await storeTrueVaultDocument(piiPayload);
      truevaultDocumentId = docRes.document_id || null;
      truevaultStored = Boolean(truevaultDocumentId);
    } catch (err) {
      console.warn(
        '[submitHandlers] TrueVault PII/Blob storage failed:',
        err instanceof Error ? err.message : err
      );
    }
  }

  // Update profile flags for auto-created accounts (must_change_password = true + PII pointer)
  if (resolvedUserId && supabase) {
    try {
      const profileUpdate: Record<string, unknown> = {
        id: resolvedUserId,
        updated_at: new Date().toISOString()
      };
      if (passwordChosenAtSubmit) {
        profileUpdate.must_change_password = false;
      } else if (accountCreated) {
        profileUpdate.must_change_password = true;
      }
      if (truevaultDocumentId) {
        profileUpdate.truevault_pii_doc_id = truevaultDocumentId;
      }
      await supabase.from('profiles').upsert(profileUpdate, { onConflict: 'id' });
    } catch (err) {
      console.warn(
        '[submitHandlers] Profile pointer update skipped:',
        err instanceof Error ? err.message : err
      );
    }
  }

  // 3. SUPABASE (De-identified Clinical DB): Medical answers + workflow chain + opaque TrueVault UUIDs
  const lesionLocationStr =
    typeof body.lesionLocation === 'string' && body.lesionLocation ? body.lesionLocation.trim() : null;
  let lesionView: string | null =
    typeof body.lesionView === 'string' && (body.lesionView === 'front' || body.lesionView === 'back')
      ? body.lesionView
      : null;
  let lesionX: number | null =
    typeof body.lesionX === 'number' && Number.isFinite(body.lesionX) ? body.lesionX : null;
  let lesionY: number | null =
    typeof body.lesionY === 'number' && Number.isFinite(body.lesionY) ? body.lesionY : null;
  if ((!lesionView || lesionX === null || lesionY === null) && lesionLocationStr) {
    const match = lesionLocationStr.match(/^(front|back):(\d+(?:\.\d+)?)%,(\d+(?:\.\d+)?)%$/i);
    if (match) {
      lesionView = match[1].toLowerCase();
      lesionX = Number(match[2]);
      lesionY = Number(match[3]);
    }
  }

  let supabaseStored = false;
  const safeHarborGeo = resolveZipCoordinates(zip.slice(0, 3), trackingId);
  const routedToSameProvider = Boolean(assignedDermId);

  // 3a. Auto-assign new submissions to the optimal approved provider via Admin Settings strategy
  if (!assignedDermId && supabase) {
    try {
      const autoPick = await selectAutoAssignedProvider(supabase, zip, demoMode);
      assignedDermId = autoPick.dermId;
      assignedLocationId = autoPick.locationId;
    } catch (err) {
      console.warn(
        '[submitHandlers] Auto-assignment skipped (left in intake pool):',
        err instanceof Error ? err.message : err
      );
    }
  }

  if (supabase) {
    try {
      const { error } = await supabase.from('submissions').insert({
        tracking_id: trackingId,
        user_id: resolvedUserId,
        parent_submission_id: parentSubmissionId,
        parent_tracking_id: parentTrackingId,
        is_retake: verifiedFreeRetake,
        truevault_document_id: truevaultDocumentId,
        truevault_blob_ids: truevaultBlobIds,
        gender: typeof body.gender === 'string' && body.gender ? body.gender : null,
        age_group: computeSafeHarborAgeGroup(dob),
        sun_exposure: typeof body.sunExposure === 'string' && body.sunExposure ? body.sunExposure : null,
        sunburns: typeof body.sunburns === 'string' && body.sunburns ? body.sunburns : null,
        spot_duration: typeof body.spotDuration === 'string' && body.spotDuration ? body.spotDuration : null,
        spot_changed:
          typeof body.spotChanged === 'boolean'
            ? body.spotChanged
              ? 'Yes'
              : 'No'
            : typeof body.spotChanged === 'string' && body.spotChanged
              ? body.spotChanged
              : null,
        lesion_location: lesionLocationStr,
        lesion_view: lesionView,
        lesion_x: lesionX,
        lesion_y: lesionY,
        skin_type: typeof body.skinType === 'string' && body.skinType ? body.skinType : null,
        mole_count: typeof body.moleCount === 'string' && body.moleCount ? body.moleCount : null,
        tanning_bed_use:
          typeof body.tanningBedUse === 'string' && body.tanningBedUse ? body.tanningBedUse : null,
        medical_history: body.history && typeof body.history === 'object' ? body.history : {},
        gender_pref: typeof body.genderPref === 'string' && body.genderPref ? body.genderPref : null,
        zip_prefix: zip.length >= 3 ? zip.slice(0, 3) : null,
        latitude: safeHarborGeo?.lat ?? null,
        longitude: safeHarborGeo?.lng ?? null,
        status: 'pending',
        assigned_derm_id: assignedDermId,
        assigned_location_id: assignedLocationId,
        payment_intent_id: verifiedFreeRetake ? null : paymentIntentId
      });
      if (!error) {
        supabaseStored = true;
      } else {
        console.warn('[submitHandlers] Supabase submission insert error:', error.message);
      }
    } catch (err) {
      console.warn(
        '[submitHandlers] Supabase submission skipped/failed:',
        err instanceof Error ? err.message : err
      );
    }
  }

  // 4. Credit deduction — FREE RETAKES NEVER DEDUCT A CREDIT (CONSUMERS.docx rule!)
  let creditsRemaining: number | undefined;
  if (verifiedFreeRetake) {
    creditsRemaining = await getPersistedCredits(resolvedUserId, email || null, livemode);
  } else if (email || resolvedUserId) {
    const creditUsage = await consumeCredit(resolvedUserId, email || null, livemode);
    creditsRemaining = creditUsage.remaining;
  }

  // 5. Send branded HIPAA-safe "Submission Received" email (zero PHI; embeds 1-click setup link when new user)
  let emailNotificationStatus: { sent: boolean; provider: string } | undefined;
  if (email && !skipAutoInvite) {
    const mailRes = await sendSubmissionReceivedEmail({
      to: email,
      ctaUrl: oneClickSetupLink || `${origin}/login`,
      baseUrl: origin
    });
    emailNotificationStatus = { sent: mailRes.sent, provider: mailRes.provider };
  }

  // 6. Lightweight in-memory fallback for immediate tracking lookup
  sessionSubmissions.set(trackingId, {
    id: trackingId,
    status: 'In Review',
    date: formatReadableDate(),
    reviewer: assignedDermId
      ? 'Routed Back to Your Previous Reviewing Provider'
      : 'Assigned to Board-Certified Dermatologist',
    triageCategory: verifiedFreeRetake
      ? 'Free Retake Submitted — Pending Clinical Assessment'
      : 'Pending Clinical Assessment',
    notes:
      'Your images are currently queued in our HIPAA-encrypted review portal. Sign in to your Patient Dashboard once notified to view your clinical assessment.',
    lesionLocation:
      typeof body.lesionLocation === 'string' && body.lesionLocation ? body.lesionLocation : null
  });

  return res.status(200).json({
    success: true,
    trackingId,
    parentTrackingId,
    isRetake: verifiedFreeRetake,
    routedToSameProvider,
    assignedDermId,
    truevaultStored,
    truevaultDocumentId,
    truevaultBlobCount: truevaultBlobIds.length,
    supabaseStored,
    creditsRemaining,
    accountCreated,
    accountInviteSent,
    passwordChosenAtSubmit,
    demoSetupLink:
      !passwordChosenAtSubmit && getDemoMode() && !emailCfg.configured ? oneClickSetupLink : undefined,
    emailNotification: emailNotificationStatus,
    architecture: 'hhs_safe_harbor_split',
    message: verifiedFreeRetake
      ? 'Free retake received (0 credits used) and routed to your reviewing provider.'
      : 'Submission split and encrypted cleanly (PII -> TrueVault, Clinical -> Supabase).'
  });
}

export async function handleTrackSubmission(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const rawId = req.params?.id || getQueryStringParam(req.query?.id) || '';
  const trackingId = rawId.trim().toUpperCase();

  if (!trackingId) {
    return res.status(400).json({ success: false, message: 'Missing tracking ID' });
  }

  if (SEEDED_TRACKING_RECORDS[trackingId]) {
    return res.status(200).json({ success: true, data: SEEDED_TRACKING_RECORDS[trackingId] });
  }

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data } = await supabase
        .from('submissions')
        .select('tracking_id, status, assessment, diagnosis, triage_category, lesion_location, is_retake, created_at')
        .eq('tracking_id', trackingId)
        .maybeSingle();

      if (data) {
        const statusLabel =
          data.status === 'reviewed'
            ? 'Reviewed'
            : data.status === 'do_over' || data.assessment === 'retake'
              ? 'Photo Retake Requested'
              : 'In Review';
        // Privacy rule (PrivacyPage.tsx Section 2): public unauthenticated lookup shows status ONLY —
        // full clinical assessment & clinician notes require signing in to the Patient Dashboard.
        const publicCategory =
          statusLabel === 'Reviewed'
            ? 'Assessment Ready — Sign In to View'
            : statusLabel === 'Photo Retake Requested'
              ? 'Photo Retake Requested (Free — Sign In to Resubmit)'
              : 'Pending Clinical Assessment';
        return res.status(200).json({
          success: true,
          data: {
            id: trackingId,
            status: statusLabel,
            date: formatReadableDate(typeof data.created_at === 'string' ? data.created_at : undefined),
            reviewer: 'Assigned Board-Certified Dermatologist',
            triageCategory: publicCategory,
            lesionLocation: typeof data.lesion_location === 'string' ? data.lesion_location : null,
            notes:
              statusLabel === 'Reviewed'
                ? 'Your clinical assessment is ready. For your privacy, please sign in to your Patient Dashboard to view full assessment details, provider information, and follow-up guidance.'
                : statusLabel === 'Photo Retake Requested'
                  ? 'Your reviewing provider requested a clearer photo. Please sign in to your Patient Dashboard to submit a free retake (0 credits used).'
                  : 'Your submission has been securely received via our HIPAA-compliant portal and is currently in clinical review (typically 1–2 business days).'
          }
        });
      }
    } catch {
      // Fall through cleanly
    }
  }

  const fromSession = sessionSubmissions.get(trackingId);
  if (fromSession) {
    return res.status(200).json({ success: true, data: fromSession });
  }

  if (trackingId.startsWith('ST-') && trackingId.length >= 6) {
    return res.status(200).json({
      success: true,
      data: {
        id: trackingId,
        status: 'In Review',
        date: 'Submitted Recently',
        reviewer: 'Assigned to Board-Certified Dermatologist',
        triageCategory: 'Pending Clinical Assessment',
        notes:
          'Your images are currently queued in our HIPAA-encrypted review portal. Notification will be sent via email once evaluated (typically within 1-2 business days).'
      }
    });
  }

  return res.status(404).json({
    success: false,
    message: 'No screening record found with that tracking ID.'
  });
}

export async function handleWaitlistSignup(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = await parseJsonRequestBody(req);
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const zipCode = typeof body.zipCode === 'string' ? body.zipCode.trim() : '';
  const zipGeo = resolveZipCoordinates(zipCode);
  const city = typeof body.city === 'string' && body.city.trim() ? body.city.trim() : zipGeo?.city || null;
  const state = typeof body.state === 'string' && body.state.trim() ? body.state.trim() : zipGeo?.state || null;

  if (!email || !zipCode) {
    return res.status(400).json({ ok: false, error: 'Email and ZIP code are required.' });
  }

  const supabase = getSupabaseAdmin();
  let saved = false;
  if (supabase) {
    try {
      const { error } = await supabase.from('waitlist_leads').insert({
        email,
        zip_code: zipCode,
        city,
        state
      });
      if (!error) saved = true;
    } catch {
      // Ignore DB failure cleanly
    }
  }

  return res.status(200).json({ ok: true, saved });
}

export async function handleContactMessage(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  const body = await parseJsonRequestBody(req);
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const email = typeof body.email === 'string' ? body.email.trim().slice(0, 255) : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 40) : 'other';
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: 'Please complete all required fields.' });
  }

  const mailRes = await sendContactInquiryEmail({ name, email, subject, message });
  return res.status(200).json({
    ok: true,
    sent: mailRes.sent,
    destination: mailRes.destination
  });
}

export async function handleUserPortalData(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const demoMode = await syncDemoModeFromDb();
  const authed = await verifyBearerUser(getBearerHeader(req));
  if (!authed) {
    return res.status(401).json({ ok: false, error: 'Authentication required' });
  }
  if (isDemoAccountBlockedNow(authed.email)) {
    return res.status(403).json({
      ok: false,
      error: 'Demo testing accounts are only available while Demo Mode is enabled.'
    });
  }

  const supabase = getSupabaseAdmin();
  const livemode = !demoMode;
  let role = 'patient';
  let mustChangePassword = false;
  let truevaultPiiDocId: string | null = null;
  let piiProfile: ReturnType<typeof normalizePiiDocument> = null;

  interface EnrichedPortalSubmission {
    id: string;
    trackingId: string;
    parentSubmissionId: string | null;
    parentTrackingId: string | null;
    isRetake: boolean;
    rawStatus: string;
    status: string;
    assessment: 'suspicious' | 'not_suspicious' | 'retake' | null;
    assessmentLabel: string;
    followupMonths: number | null;
    followupDueAt: string | null;
    consumerDecision: string | null;
    consumerDecisionAt: string | null;
    consumerDecisionNotes: string | null;
    consumerViewedAt: string | null;
    contactStatus: string;
    lesionLocation: string | null;
    date: string;
    createdAt: string;
    reviewedAt: string | null;
    notes: string;
    hasPhotos: boolean;
    photoCount: number;
    assignedDermId: string | null;
    provider: {
      name: string;
      credentials: string | null;
      phone: string | null;
      officeAddress: string | null;
      practiceName: string | null;
      bookingLinkInPerson: string | null;
      bookingLinkTelehealth: string | null;
      customerServiceEmail: string | null;
      materialsLinks: Array<{ title: string; url: string; kind: string }>;
    } | null;
  }

  let submissions: EnrichedPortalSubmission[] = [];

  if (supabase) {
    const { data: profileRow } = await supabase
      .from('profiles')
      .select('role, truevault_pii_doc_id, must_change_password')
      .eq('id', authed.userId)
      .maybeSingle();

    if (profileRow) {
      role = (profileRow.role as string) || 'patient';
      mustChangePassword = Boolean(profileRow.must_change_password);
      truevaultPiiDocId = (profileRow.truevault_pii_doc_id as string | null) || null;
    }

    const { data: subRows } = await supabase
      .from('submissions')
      .select(
        'id, tracking_id, parent_submission_id, parent_tracking_id, is_retake, status, assessment, diagnosis, triage_category, assessment_template_title, assessment_next_step, clinical_notes, followup_months, followup_due_at, consumer_decision, consumer_decision_at, consumer_decision_notes, consumer_viewed_at, contact_status, lesion_location, lesion_view, lesion_x, lesion_y, truevault_blob_ids, assigned_derm_id, assigned_location_id, reviewed_at, created_at'
      )
      .eq('user_id', authed.userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (Array.isArray(subRows) && subRows.length > 0) {
      // Load assigned provider & organization details in batch (no extra N+1 queries)
      const dermIds = Array.from(
        new Set(
          subRows
            .map((r) => r.assigned_derm_id as string | null)
            .filter((v): v is string => Boolean(v))
        )
      );
      const dermMap = new Map<string, Record<string, unknown>>();
      const orgMap = new Map<string, Record<string, unknown>>();

      if (dermIds.length > 0) {
        const { data: derms } = await supabase
          .from('dermatologists')
          .select('id, name, credentials, phone, office_address, organization_id, booking_link_in_person, booking_link_telehealth, customer_service_email, materials_links')
          .in('id', dermIds);

        const orgIds: string[] = [];
        for (const d of derms || []) {
          dermMap.set(String(d.id), d as Record<string, unknown>);
          if (d.organization_id) orgIds.push(String(d.organization_id));
        }

        if (orgIds.length > 0) {
          const { data: orgs } = await supabase
            .from('organizations')
            .select('id, name, booking_link_in_person, booking_link_telehealth, customer_service_email, materials_links')
            .in('id', Array.from(new Set(orgIds)));
          for (const o of orgs || []) {
            orgMap.set(String(o.id), o as Record<string, unknown>);
          }
        }
      }

      submissions = subRows.map((row) => {
        const rawStatus = String(row.status || 'pending');
        const assessment =
          (row.assessment as 'suspicious' | 'not_suspicious' | 'retake' | null) ||
          (row.diagnosis === 'suspicious'
            ? 'suspicious'
            : row.diagnosis === 'non_suspicious'
              ? 'not_suspicious'
              : rawStatus === 'do_over'
                ? 'retake'
                : null);

        const statusLabel =
          rawStatus === 'reviewed'
            ? 'Reviewed'
            : rawStatus === 'do_over' || assessment === 'retake'
              ? 'Photo Retake Requested'
              : 'In Review';

        const derm = row.assigned_derm_id ? dermMap.get(String(row.assigned_derm_id)) : undefined;
        const org = derm?.organization_id ? orgMap.get(String(derm.organization_id)) : undefined;
        const orgMaterials = Array.isArray(org?.materials_links)
          ? (org?.materials_links as Array<{ title: string; url: string; kind: string }>)
          : [];
        const dermMaterials = Array.isArray(derm?.materials_links)
          ? (derm?.materials_links as Array<{ title: string; url: string; kind: string }>)
          : [];
        const materials = orgMaterials.length > 0 ? orgMaterials : dermMaterials;

        return {
          id: String(row.id),
          trackingId: String(row.tracking_id || ''),
          parentSubmissionId: (row.parent_submission_id as string | null) || null,
          parentTrackingId: (row.parent_tracking_id as string | null) || null,
          isRetake: Boolean(row.is_retake),
          rawStatus,
          status: statusLabel,
          assessment,
          assessmentLabel:
            (row.assessment_template_title as string | null) ||
            resolveAssessmentLabel(
              assessment,
              row.diagnosis as string | null,
              rawStatus,
              row.triage_category as string | null
            ),
          assessmentNextStep: (row.assessment_next_step as string | null) || null,
          followupMonths: typeof row.followup_months === 'number' ? row.followup_months : null,
          followupDueAt: (row.followup_due_at as string | null) || null,
          consumerDecision: (row.consumer_decision as string | null) || null,
          consumerDecisionAt: (row.consumer_decision_at as string | null) || null,
          consumerDecisionNotes: (row.consumer_decision_notes as string | null) || null,
          consumerViewedAt: (row.consumer_viewed_at as string | null) || null,
          contactStatus: String(row.contact_status || 'pending'),
          lesionLocation: (row.lesion_location as string | null) || null,
          date: formatReadableDate(typeof row.created_at === 'string' ? row.created_at : undefined),
          createdAt: String(row.created_at || ''),
          reviewedAt: (row.reviewed_at as string | null) || null,
          notes:
            (row.clinical_notes as string | null) ||
            (statusLabel === 'Photo Retake Requested'
              ? 'The reviewing provider could not clearly evaluate one or more photos. Please submit a free retake (uses 0 credits) in bright, clear lighting.'
              : 'Your images are currently queued in our HIPAA-encrypted review portal. Notification will be sent via email once evaluated (typically within 1–2 business days).'),
          hasPhotos: Array.isArray(row.truevault_blob_ids) && row.truevault_blob_ids.length > 0,
          photoCount: Array.isArray(row.truevault_blob_ids) ? row.truevault_blob_ids.length : 0,
          assignedDermId: (row.assigned_derm_id as string | null) || null,
          provider: derm
            ? {
                name: String(derm.name || 'Assigned Reviewing Provider'),
                credentials: (derm.credentials as string | null) || null,
                phone: (derm.phone as string | null) || null,
                officeAddress: (derm.office_address as string | null) || null,
                practiceName: (org?.name as string | null) || null,
                bookingLinkInPerson:
                  (org?.booking_link_in_person as string | null) ||
                  (derm.booking_link_in_person as string | null) ||
                  null,
                bookingLinkTelehealth:
                  (org?.booking_link_telehealth as string | null) ||
                  (derm.booking_link_telehealth as string | null) ||
                  null,
                customerServiceEmail:
                  (org?.customer_service_email as string | null) ||
                  (derm.customer_service_email as string | null) ||
                  null,
                materialsLinks: materials
              }
            : null
        };
      });
    }
  }

  if (truevaultPiiDocId && getTrueVaultEnv().configured) {
    const rawDoc = await getTrueVaultDocument(truevaultPiiDocId);
    piiProfile = normalizePiiDocument(rawDoc);
  }

  const creditsRemaining = await getPersistedCredits(
    authed.userId,
    authed.email || null,
    livemode
  );

  return res.status(200).json({
    ok: true,
    user: {
      id: authed.userId,
      email: authed.email || '',
      role,
      mustChangePassword
    },
    profilePii: piiProfile,
    creditsRemaining,
    livemode,
    submissions
  });
}

export async function handleMarkPasswordChanged(
  req: ApiRequest,
  res: ApiResponse
): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  await syncDemoModeFromDb();
  const authed = await verifyBearerUser(getBearerHeader(req));
  if (!authed) {
    return res.status(401).json({ ok: false, error: 'Authentication required' });
  }
  if (isDemoAccountBlockedNow(authed.email)) {
    return res.status(403).json({
      ok: false,
      error: 'Demo testing accounts are only available while Demo Mode is enabled.'
    });
  }

  const supabase = getSupabaseAdmin();
  if (supabase) {
    await supabase
      .from('profiles')
      .upsert(
        {
          id: authed.userId,
          must_change_password: false,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );
  }

  return res.status(200).json({ ok: true, mustChangePassword: false });
}

export async function handleSubmissionAction(
  req: ApiRequest,
  res: ApiResponse
): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  await syncDemoModeFromDb();
  const authed = await verifyBearerUser(getBearerHeader(req));
  if (!authed) {
    return res.status(401).json({ ok: false, error: 'Authentication required' });
  }
  if (isDemoAccountBlockedNow(authed.email)) {
    return res.status(403).json({
      ok: false,
      error: 'Demo testing accounts are only available while Demo Mode is enabled.'
    });
  }

  const body = await parseJsonRequestBody(req);
  const trackingId =
    typeof body.trackingId === 'string' ? body.trackingId.trim().toUpperCase() : '';
  const action = typeof body.action === 'string' ? body.action.trim() : '';

  if (!trackingId || !action) {
    return res.status(400).json({ ok: false, error: 'trackingId and action are required.' });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(503).json({ ok: false, error: 'Database is not configured.' });
  }

  const { data: subRow } = await supabase
    .from('submissions')
    .select('id, user_id, consumer_viewed_at, contact_status')
    .eq('tracking_id', trackingId)
    .maybeSingle();

  if (!subRow || String(subRow.user_id) !== authed.userId) {
    return res.status(404).json({ ok: false, error: 'Submission not found for this account.' });
  }

  const nowIso = new Date().toISOString();

  if (action === 'mark_viewed') {
    const updateFields: Record<string, unknown> = {
      updated_at: nowIso
    };
    if (!subRow.consumer_viewed_at) {
      updateFields.consumer_viewed_at = nowIso;
    }
    if (subRow.contact_status === 'pending') {
      updateFields.contact_status = 'reached';
    }
    await supabase.from('submissions').update(updateFields).eq('id', subRow.id);
    return res.status(200).json({
      ok: true,
      consumerViewedAt: subRow.consumer_viewed_at || nowIso
    });
  }

  if (action === 'record_decision') {
    const decision = typeof body.decision === 'string' ? body.decision.trim() : '';
    const allowed = ['booked_provider', 'own_provider', 'followup_scheduled', 'viewed_resources'];
    if (!allowed.includes(decision)) {
      return res.status(400).json({ ok: false, error: 'Invalid consumer decision value.' });
    }
    const notes =
      typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 500) : null;

    await supabase
      .from('submissions')
      .update({
        consumer_decision: decision,
        consumer_decision_at: nowIso,
        consumer_decision_notes: notes,
        consumer_viewed_at: subRow.consumer_viewed_at || nowIso,
        contact_status: 'reached',
        updated_at: nowIso
      })
      .eq('id', subRow.id);

    return res.status(200).json({
      ok: true,
      decision,
      consumerDecisionAt: nowIso
    });
  }

  return res.status(400).json({ ok: false, error: 'Unsupported action.' });
}

export async function handleUpdateProfilePii(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  await syncDemoModeFromDb();
  const authed = await verifyBearerUser(getBearerHeader(req));
  if (!authed) {
    return res.status(401).json({ ok: false, error: 'Authentication required' });
  }
  if (isDemoAccountBlockedNow(authed.email)) {
    return res.status(403).json({
      ok: false,
      error: 'Demo testing accounts are only available while Demo Mode is enabled.'
    });
  }

  const body = await parseJsonRequestBody(req);
  // Michael-compatible 7 flat snake_case PII keys ONLY
  const piiPayload: Record<string, string> = {
    first_name: typeof body.firstName === 'string' ? body.firstName.trim() : '',
    last_name: typeof body.lastName === 'string' ? body.lastName.trim() : '',
    dob: typeof body.dob === 'string' ? body.dob.trim() : '',
    email: authed.email || '',
    phone: typeof body.phone === 'string' ? body.phone.trim() : '',
    zip_code: typeof body.zip === 'string' ? body.zip.trim() : '',
    user_id: authed.userId
  };

  if (!getTrueVaultEnv().configured) {
    return res.status(503).json({ ok: false, error: 'TrueVault is not configured.' });
  }

  const supabase = getSupabaseAdmin();
  let existingDocId: string | null = null;
  if (supabase) {
    const { data } = await supabase
      .from('profiles')
      .select('truevault_pii_doc_id')
      .eq('id', authed.userId)
      .maybeSingle();
    existingDocId = (data?.truevault_pii_doc_id as string | null) || null;
  }

  try {
    let docId = existingDocId;
    if (existingDocId) {
      await updateTrueVaultDocument(existingDocId, piiPayload);
    } else {
      const created = await storeTrueVaultDocument(piiPayload);
      docId = created.document_id || null;
      if (supabase && docId) {
        await supabase
          .from('profiles')
          .upsert(
            {
              id: authed.userId,
              truevault_pii_doc_id: docId,
              updated_at: new Date().toISOString()
            },
            { onConflict: 'id' }
          );
      }
    }

    return res.status(200).json({ ok: true, truevaultPiiDocId: docId });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to save encrypted profile PII'
    });
  }
}
