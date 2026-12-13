import crypto from 'crypto';
import type { ApiRequest, ApiResponse } from './httpTypes';
import { getSupabaseAdmin, verifyBearerUser } from './supabaseServer';
import { getDemoMode, setDemoMode } from './stripeConfig';
import { isDemoAccountBlockedNow } from './demoAccounts';
import { haversineMiles, resolveZipCoordinates, resolveZipCoordinatesAsync, warmZipCache } from './zipGeo';

function getBearerHeader(req: ApiRequest): string | undefined {
  const raw = req.headers.authorization;
  return Array.isArray(raw) ? raw[0] : raw;
}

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

async function verifyAdminAccess(
  req: ApiRequest,
  res: ApiResponse
): Promise<{ userId: string; email: string } | null> {
  const authed = await verifyBearerUser(getBearerHeader(req));
  if (!authed) {
    res.status(401).json({ ok: false, error: 'Authentication required' });
    return null;
  }

  if (isDemoAccountBlockedNow(authed.email)) {
    res.status(403).json({
      ok: false,
      error: 'Demo admin account is only available while Demo Mode is ON.'
    });
    return null;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    res.status(503).json({ ok: false, error: 'Database is not configured' });
    return null;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', authed.userId)
    .maybeSingle();

  if (String(profile?.role || '') !== 'admin') {
    res.status(403).json({ ok: false, error: 'Administrator role required.' });
    return null;
  }

  return { userId: authed.userId, email: authed.email || '' };
}

async function loadFullAdminSnapshot() {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error('Database is not configured');

  const [
    settingsRes,
    orgsRes,
    locsRes,
    dermsRes,
    dermLocsRes,
    subsRes,
    leadsRes,
    profilesRes,
    usersRes
  ] = await Promise.all([
    supabase.from('admin_settings').select('key, value'),
    supabase.from('organizations').select('*').order('created_at', { ascending: false }),
    supabase.from('practice_locations').select('*').order('created_at', { ascending: true }),
    supabase.from('dermatologists').select('*').order('created_at', { ascending: false }),
    supabase.from('dermatologist_locations').select('dermatologist_id, location_id'),
    supabase
      .from('submissions')
      .select(
        'id, tracking_id, user_id, status, assessment, diagnosis, contact_status, assigned_derm_id, assigned_location_id, latitude, longitude, zip_prefix, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(250),
    supabase.from('waitlist_leads').select('*').order('created_at', { ascending: false }).limit(250),
    supabase.from('profiles').select('id, role, created_at'),
    supabase.auth.admin.listUsers({ page: 1, perPage: 200 })
  ]);

  // 1. Settings + Demo Mode sync
  const settingsMap = new Map<string, string>();
  for (const row of settingsRes.data || []) {
    settingsMap.set(String(row.key), String(row.value));
  }
  const dbDemo = settingsMap.get('demo_mode');
  const demoMode = dbDemo !== undefined ? dbDemo === 'true' : getDemoMode();
  setDemoMode(demoMode);

  const settings = {
    assignment_radius_miles: settingsMap.get('assignment_radius_miles') || '50',
    assignment_strategy: (['closest', 'balanced', 'round_robin'].includes(
      settingsMap.get('assignment_strategy') || ''
    )
      ? settingsMap.get('assignment_strategy')
      : 'balanced') as 'closest' | 'balanced' | 'round_robin',
    max_active_cases: settingsMap.get('max_active_cases') || '20',
    workload_weight: settingsMap.get('workload_weight') || '50',
    review_time_limit_bdays: settingsMap.get('review_time_limit_bdays') || '2'
  };

  // 2. Organizations
  const organizations = (orgsRes.data || []).map((o) => ({
    id: String(o.id),
    name: String(o.name || ''),
    address: String(o.address || ''),
    allowed_domain: (o.allowed_domain as string | null) || '',
    join_code: (o.join_code as string | null) || '',
    accepting_submissions: Boolean(o.accepting_submissions),
    approved: Boolean(o.approved),
    admin_user_id: (o.admin_user_id as string | null) || null,
    created_at: String(o.created_at || new Date().toISOString()),
    customer_service_email: (o.customer_service_email as string | null) || '',
    booking_link_in_person: (o.booking_link_in_person as string | null) || '',
    booking_link_telehealth: (o.booking_link_telehealth as string | null) || '',
    service_zips: Array.isArray(o.service_zips) ? (o.service_zips as string[]) : [],
    materials_links: Array.isArray(o.materials_links) ? o.materials_links : []
  }));

  // Warm exact US ZIP coordinates cache in parallel across all active offices, dermatologists & service ZIPs
  const zipsToWarm: string[] = [];
  for (const o of orgsRes.data || []) {
    if (Array.isArray(o.service_zips)) zipsToWarm.push(...(o.service_zips as string[]));
  }
  for (const l of locsRes.data || []) {
    if (l.zip_code) zipsToWarm.push(String(l.zip_code));
    if (Array.isArray(l.service_zips)) zipsToWarm.push(...(l.service_zips as string[]));
  }
  for (const d of dermsRes.data || []) {
    if (d.zip_code) zipsToWarm.push(String(d.zip_code));
    if (Array.isArray(d.service_zips)) zipsToWarm.push(...(d.service_zips as string[]));
  }
  await warmZipCache(zipsToWarm);

  // 3. Practice Locations (with automatic ZIP geolocation fallback for Leaflet Map)
  const practice_locations = (locsRes.data || []).map((l) => {
    const zip = String(l.zip_code || '');
    const geo =
      typeof l.latitude === 'number' && typeof l.longitude === 'number'
        ? { lat: l.latitude, lng: l.longitude }
        : resolveZipCoordinates(zip);
    return {
      id: String(l.id),
      organization_id: String(l.organization_id),
      name: String(l.name || 'Main office'),
      address: String(l.address || ''),
      zip_code: zip,
      phone: (l.phone as string | null) || '',
      active: Boolean(l.active),
      latitude: geo?.lat ?? null,
      longitude: geo?.lng ?? null,
      customer_service_email: (l.customer_service_email as string | null) || '',
      booking_link_in_person: (l.booking_link_in_person as string | null) || '',
      booking_link_telehealth: (l.booking_link_telehealth as string | null) || '',
      service_zips: Array.isArray(l.service_zips) ? (l.service_zips as string[]) : [],
      appointment_clinician_policy:
        l.appointment_clinician_policy === 'same_reviewer_only'
          ? ('same_reviewer_only' as const)
          : ('different_allowed' as const),
      designated_appointment_clinicians:
        (l.designated_appointment_clinicians as string | null) || null
    };
  });

  const locById = new Map(practice_locations.map((l) => [l.id, l]));
  const firstLocByOrg = new Map<string, (typeof practice_locations)[number]>();
  for (const loc of practice_locations) {
    if (!firstLocByOrg.has(loc.organization_id)) firstLocByOrg.set(loc.organization_id, loc);
  }

  // 4. Derm <-> Location links
  const dermatologist_locations = (dermLocsRes.data || []).map((dl) => ({
    dermatologist_id: String(dl.dermatologist_id),
    location_id: String(dl.location_id)
  }));

  const firstLocForDerm = new Map<string, (typeof practice_locations)[number]>();
  for (const link of dermatologist_locations) {
    if (!firstLocForDerm.has(link.dermatologist_id)) {
      const loc = locById.get(link.location_id);
      if (loc) firstLocForDerm.set(link.dermatologist_id, loc);
    }
  }

  // 5. Dermatologists (with automatic geolocation from row, assigned office, or ZIP)
  const dermatologists = (dermsRes.data || []).map((d) => {
    const id = String(d.id);
    const linkedLoc = firstLocForDerm.get(id) || (d.organization_id ? firstLocByOrg.get(String(d.organization_id)) : undefined);
    const zip = String(d.zip_code || linkedLoc?.zip_code || '');
    const geo =
      typeof d.latitude === 'number' && typeof d.longitude === 'number'
        ? { lat: d.latitude, lng: d.longitude }
        : linkedLoc?.latitude != null && linkedLoc?.longitude != null
          ? { lat: linkedLoc.latitude, lng: linkedLoc.longitude }
          : resolveZipCoordinates(zip);

    return {
      id,
      name: String(d.name || ''),
      email: (d.email as string | null) || null,
      pending_email: Boolean(d.pending_email),
      account_type: d.account_type === 'individual' ? ('individual' as const) : ('practice' as const),
      organization_id: (d.organization_id as string | null) || null,
      clinical_role: (['physician', 'physician_assistant', 'nurse_practitioner'].includes(
        String(d.clinical_role || '')
      )
        ? d.clinical_role
        : 'physician') as 'physician' | 'physician_assistant' | 'nurse_practitioner',
      credentials: (d.credentials as string | null) || null,
      npi_number: (d.npi_number as string | null) || null,
      avatar_url: (d.avatar_url as string | null) || '',
      license_number: (d.license_number as string | null) || '',
      phone: (d.phone as string | null) || '',
      office_address: (d.office_address as string | null) || linkedLoc?.address || '',
      zip_code: zip,
      latitude: geo?.lat ?? null,
      longitude: geo?.lng ?? null,
      business_hours_start: (d.business_hours_start as string | null) || '09:00',
      business_hours_end: (d.business_hours_end as string | null) || '17:00',
      business_days: Array.isArray(d.business_days)
        ? (d.business_days as string[])
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      insurance_accepted: Array.isArray(d.insurance_accepted)
        ? (d.insurance_accepted as string[])
        : [],
      approved: Boolean(d.approved),
      accepting_submissions: Boolean(d.accepting_submissions),
      created_at: String(d.created_at || new Date().toISOString()),
      agreements: []
    };
  });

  // 6. Submissions (with Safe Harbor coordinates & live Haversine distances to every office!)
  const subCountByUser = new Map<string, number>();
  const submissions = (subsRes.data || []).map((s) => {
    const uid = s.user_id ? String(s.user_id) : '';
    if (uid) subCountByUser.set(uid, (subCountByUser.get(uid) || 0) + 1);

    const trackingId = String(s.tracking_id || s.id);
    const zipPrefix = String(s.zip_prefix || '');
    const geo =
      typeof s.latitude === 'number' && typeof s.longitude === 'number'
        ? { lat: s.latitude, lng: s.longitude }
        : resolveZipCoordinates(zipPrefix, trackingId);

    const officeDistances: Record<string, number> = {};
    if (geo) {
      for (const loc of practice_locations) {
        if (loc.latitude != null && loc.longitude != null) {
          officeDistances[loc.id] = haversineMiles(geo.lat, geo.lng, loc.latitude, loc.longitude);
        }
      }
    }

    const rawStatus = String(s.status || 'pending');
    const normalizedStatus: 'pending' | 'reviewed' | 'do_over' =
      rawStatus === 'reviewed' ? 'reviewed' : rawStatus === 'do_over' ? 'do_over' : 'pending';
    const normalizedDiagnosis: 'suspicious' | 'non_suspicious' | null =
      s.diagnosis === 'suspicious' || s.assessment === 'suspicious'
        ? 'suspicious'
        : s.diagnosis === 'non_suspicious' || s.assessment === 'not_suspicious'
          ? 'non_suspicious'
          : null;

    return {
      id: String(s.id),
      tracking_id: trackingId,
      user_id: uid,
      status: normalizedStatus,
      diagnosis: normalizedDiagnosis,
      contact_status: String(s.contact_status || 'pending'),
      assigned_derm_id: (s.assigned_derm_id as string | null) || null,
      assigned_location_id: (s.assigned_location_id as string | null) || null,
      latitude: geo?.lat ?? null,
      longitude: geo?.lng ?? null,
      zip_code: zipPrefix ? `${zipPrefix}xx` : '',
      officeDistances,
      created_at: String(s.created_at || new Date().toISOString())
    };
  });

  // 7. Users + Ops Accounts
  const roleByUser = new Map<string, 'patient' | 'dermatologist' | 'practice_admin' | 'admin'>();
  for (const p of profilesRes.data || []) {
    const r = String(p.role || 'patient');
    if (r === 'admin' || r === 'dermatologist' || r === 'practice_admin' || r === 'patient') {
      roleByUser.set(String(p.id), r);
    }
  }

  const orgByAdminUser = new Map<string, string>();
  for (const o of organizations) {
    if (o.admin_user_id) orgByAdminUser.set(o.admin_user_id, o.id);
  }

  const authUsers = usersRes.data?.users || [];
  const users = authUsers.map((u) => ({
    id: u.id,
    email: u.email || '',
    role: roleByUser.get(u.id) || ('patient' as const),
    submissionCount: subCountByUser.get(u.id) || 0,
    created_at: u.created_at || new Date().toISOString()
  }));

  const ops_accounts = authUsers
    .filter((u) => orgByAdminUser.has(u.id) || roleByUser.get(u.id) === 'practice_admin')
    .map((u) => ({
      user_id: u.id,
      organization_id: orgByAdminUser.get(u.id) || organizations[0]?.id || '',
      email: u.email || '',
      name: (u.user_metadata?.name as string) || (u.email ? u.email.split('@')[0] : 'Practice Admin'),
      role: orgByAdminUser.has(u.id) ? ('owner' as const) : ('manager' as const),
      last_sign_in_at: u.last_sign_in_at || null,
      agreement: null
    }));

  // 8. Waitlist Leads
  const waitlist_leads = (leadsRes.data || []).map((w) => {
    const zip = String(w.zip_code || '');
    const geo = resolveZipCoordinates(zip);
    return {
      id: String(w.id),
      email: String(w.email || ''),
      zip_code: zip,
      city: String(w.city || geo?.city || ''),
      state: String(w.state || geo?.state || ''),
      created_at: String(w.created_at || new Date().toISOString())
    };
  });

  // 9. Consolidated Covered ZIP Directory (Dermatologists + Practice Offices + Explicit Service ZIPs)
  const orgById = new Map(organizations.map((o) => [o.id, o]));
  const coveredMap = new Map<
    string,
    {
      zip: string;
      city: string;
      state: string;
      lat: number | null;
      lng: number | null;
      source: 'dermatologist' | 'office' | 'service_zip';
      entityName: string;
      active: boolean;
    }
  >();

  const registerCoveredZip = (
    rawZip: string,
    source: 'dermatologist' | 'office' | 'service_zip',
    entityName: string,
    active: boolean,
    explicitLat?: number | null,
    explicitLng?: number | null
  ) => {
    const zip = String(rawZip || '').replace(/\D/g, '').slice(0, 5);
    if (!/^\d{5}$/.test(zip)) return;
    const geo = resolveZipCoordinates(zip);
    const key = `${zip}:${source}:${entityName}`;
    const existing = coveredMap.get(key);
    if (existing && existing.active) return;
    coveredMap.set(key, {
      zip,
      city: geo?.city || '',
      state: geo?.state || '',
      lat: typeof explicitLat === 'number' ? explicitLat : (geo?.lat ?? null),
      lng: typeof explicitLng === 'number' ? explicitLng : (geo?.lng ?? null),
      source,
      entityName,
      active
    });
  };

  for (const d of dermatologists) {
    const org = d.organization_id ? orgById.get(d.organization_id) : null;
    const isActive = Boolean(d.approved && d.accepting_submissions && (!org || (org.approved && org.accepting_submissions)));
    if (d.zip_code) {
      registerCoveredZip(d.zip_code, 'dermatologist', d.name || 'Clinician', isActive, d.latitude, d.longitude);
    }
  }
  for (const dRaw of dermsRes.data || []) {
    const dId = String(dRaw.id);
    const dNorm = dermatologists.find((x) => x.id === dId);
    const org = dNorm?.organization_id ? orgById.get(dNorm.organization_id) : null;
    const isActive = Boolean(dNorm?.approved && dNorm?.accepting_submissions && (!org || (org.approved && org.accepting_submissions)));
    if (Array.isArray(dRaw.service_zips)) {
      for (const sz of dRaw.service_zips as string[]) {
        registerCoveredZip(sz, 'service_zip', dNorm?.name || 'Clinician', isActive);
      }
    }
  }
  for (const loc of practice_locations) {
    const org = orgById.get(loc.organization_id);
    const isActive = Boolean(loc.active && (!org || (org.approved && org.accepting_submissions)));
    const label = org ? `${org.name} — ${loc.name}` : loc.name;
    if (loc.zip_code) {
      registerCoveredZip(loc.zip_code, 'office', label, isActive, loc.latitude, loc.longitude);
    }
    for (const sz of loc.service_zips || []) {
      registerCoveredZip(sz, 'service_zip', label, isActive);
    }
  }
  for (const org of organizations) {
    const isActive = Boolean(org.approved && org.accepting_submissions);
    for (const sz of org.service_zips || []) {
      registerCoveredZip(sz, 'service_zip', org.name, isActive);
    }
  }

  const covered_zips = Array.from(coveredMap.values()).sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return a.zip.localeCompare(b.zip);
  });

  return {
    demoMode,
    settings,
    organizations,
    practice_locations,
    ops_accounts,
    dermatologists,
    dermatologist_locations,
    submissions,
    users,
    waitlist_leads,
    covered_zips
  };
}

/**
 * GET /api/admin/data
 * Returns live, de-identified Admin Console state from Supabase Pro (admin role required).
 */
export async function handleAdminData(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const adminUser = await verifyAdminAccess(req, res);
  if (!adminUser) return;

  try {
    const state = await loadFullAdminSnapshot();
    return res.status(200).json({ ok: true, state });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to load admin data'
    });
  }
}

/**
 * POST /api/admin/action
 * Executes live Supabase mutations for all 9 Admin Console tabs (admin role required).
 */
export async function handleAdminAction(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const adminUser = await verifyAdminAccess(req, res);
  if (!adminUser) return;

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ ok: false, error: 'Database not configured' });

  const body = await parseJsonRequestBody(req);
  const action = typeof body.action === 'string' ? body.action.trim() : '';
  let extraResult: Record<string, unknown> = {};

  try {
    if (action === 'approve_derm') {
      const dermId = String(body.dermId || '').trim();
      const orgId = body.orgId ? String(body.orgId).trim() : null;
      if (!dermId) return res.status(400).json({ ok: false, error: 'dermId required' });
      await supabase
        .from('dermatologists')
        .update({ approved: true, accepting_submissions: true })
        .eq('id', dermId);
      if (orgId) {
        await supabase
          .from('organizations')
          .update({ approved: true, accepting_submissions: true })
          .eq('id', orgId);
      }
    } else if (action === 'reject_derm' || action === 'delete_derm') {
      const dermId = String(body.dermId || '').trim();
      if (!dermId) return res.status(400).json({ ok: false, error: 'dermId required' });
      await supabase.from('dermatologist_locations').delete().eq('dermatologist_id', dermId);
      await supabase.from('dermatologists').delete().eq('id', dermId);
    } else if (action === 'update_derm') {
      const dermId = String(body.dermId || '').trim();
      const patch = (body.patch && typeof body.patch === 'object' ? body.patch : {}) as Record<string, unknown>;
      if (!dermId) return res.status(400).json({ ok: false, error: 'dermId required' });
      const dbPatch: Record<string, unknown> = {};
      const allowed = [
        'name',
        'email',
        'pending_email',
        'clinical_role',
        'credentials',
        'npi_number',
        'avatar_url',
        'license_number',
        'phone',
        'office_address',
        'zip_code',
        'approved',
        'accepting_submissions'
      ];
      for (const k of allowed) {
        if (patch[k] !== undefined) dbPatch[k] = patch[k];
      }
      if (typeof dbPatch.zip_code === 'string' && dbPatch.zip_code) {
        const geo = await resolveZipCoordinatesAsync(dbPatch.zip_code);
        if (geo) {
          dbPatch.latitude = geo.lat;
          dbPatch.longitude = geo.lng;
        }
      }
      if (Object.keys(dbPatch).length > 0) {
        await supabase.from('dermatologists').update(dbPatch).eq('id', dermId);
      }
    } else if (action === 'assign_submission') {
      const submissionId = String(body.submissionId || '').trim();
      if (!submissionId) return res.status(400).json({ ok: false, error: 'submissionId required' });
      await supabase
        .from('submissions')
        .update({
          assigned_derm_id: body.assignedDermId ? String(body.assignedDermId) : null,
          assigned_location_id: body.assignedLocationId ? String(body.assignedLocationId) : null,
          updated_at: new Date().toISOString()
        })
        .eq('id', submissionId);
    } else if (action === 'delete_submission') {
      const submissionId = String(body.submissionId || '').trim();
      if (!submissionId) return res.status(400).json({ ok: false, error: 'submissionId required' });
      await supabase.from('submissions').delete().eq('id', submissionId);
    } else if (action === 'update_user_role') {
      const userId = String(body.userId || '').trim();
      const role = String(body.role || '').trim();
      if (!userId || !['patient', 'dermatologist', 'practice_admin', 'admin'].includes(role)) {
        return res.status(400).json({ ok: false, error: 'Valid userId and role required' });
      }
      if (userId === adminUser.userId && role !== 'admin') {
        return res.status(400).json({ ok: false, error: 'You cannot demote your own admin account.' });
      }
      await supabase
        .from('profiles')
        .upsert({ id: userId, role, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    } else if (action === 'delete_user') {
      const userId = String(body.userId || '').trim();
      if (!userId) return res.status(400).json({ ok: false, error: 'userId required' });
      if (userId === adminUser.userId) {
        return res.status(400).json({ ok: false, error: 'You cannot delete your own admin account.' });
      }
      await supabase.auth.admin.deleteUser(userId);
    } else if (action === 'toggle_org_accepting') {
      const orgId = String(body.orgId || '').trim();
      await supabase
        .from('organizations')
        .update({ accepting_submissions: Boolean(body.accepting) })
        .eq('id', orgId);
    } else if (action === 'save_org_settings') {
      const orgId = String(body.orgId || '').trim();
      const patch = (body.patch && typeof body.patch === 'object' ? body.patch : {}) as Record<string, unknown>;
      const dbPatch: Record<string, unknown> = {};
      const allowed = [
        'name',
        'address',
        'allowed_domain',
        'join_code',
        'approved',
        'accepting_submissions',
        'customer_service_email',
        'booking_link_in_person',
        'booking_link_telehealth',
        'service_zips',
        'materials_links'
      ];
      for (const k of allowed) {
        if (patch[k] !== undefined) dbPatch[k] = patch[k];
      }
      if (Object.keys(dbPatch).length > 0) {
        await supabase.from('organizations').update(dbPatch).eq('id', orgId);
      }
    } else if (action === 'delete_org') {
      const orgId = String(body.orgId || '').trim();
      await supabase
        .from('dermatologists')
        .update({ organization_id: null, accepting_submissions: false })
        .eq('organization_id', orgId);
      await supabase.from('organizations').delete().eq('id', orgId);
    } else if (action === 'onboard_practice') {
      const orgIn = (body.org || {}) as Record<string, unknown>;
      const locsIn = Array.isArray(body.locations) ? (body.locations as Array<Record<string, unknown>>) : [];
      const clinsIn = Array.isArray(body.clinicians) ? (body.clinicians as Array<Record<string, unknown>>) : [];
      const opsIn = body.opsAccount && typeof body.opsAccount === 'object' ? (body.opsAccount as Record<string, unknown>) : null;

      let opsUserId: string | null = null;
      if (opsIn && typeof opsIn.email === 'string' && opsIn.email.trim()) {
        const tempPwd =
          typeof body.opsTempPassword === 'string' && body.opsTempPassword.length >= 8
            ? body.opsTempPassword
            : crypto.randomBytes(8).toString('hex') + 'A1!';
        const { data: createdOps } = await supabase.auth.admin.createUser({
          email: opsIn.email.trim().toLowerCase(),
          password: tempPwd,
          email_confirm: true,
          user_metadata: { name: opsIn.name || 'Practice Admin' }
        });
        if (createdOps?.user?.id) {
          opsUserId = createdOps.user.id;
          await supabase.from('profiles').upsert({
            id: opsUserId,
            role: 'practice_admin',
            must_change_password: true,
            updated_at: new Date().toISOString()
          });
          extraResult = { opsTempPassword: tempPwd, opsEmail: opsIn.email.trim().toLowerCase() };
        }
      }

      const { data: createdOrg, error: orgErr } = await supabase
        .from('organizations')
        .insert({
          name: String(orgIn.name || 'New Practice'),
          address: String(orgIn.address || ''),
          allowed_domain: orgIn.allowed_domain ? String(orgIn.allowed_domain) : null,
          join_code: String(orgIn.join_code || crypto.randomBytes(4).toString('hex')),
          accepting_submissions: true,
          approved: true,
          admin_user_id: opsUserId,
          customer_service_email: orgIn.customer_service_email ? String(orgIn.customer_service_email) : null,
          booking_link_in_person: orgIn.booking_link_in_person ? String(orgIn.booking_link_in_person) : null,
          booking_link_telehealth: orgIn.booking_link_telehealth ? String(orgIn.booking_link_telehealth) : null,
          service_zips: Array.isArray(orgIn.service_zips) ? orgIn.service_zips : [],
          materials_links: Array.isArray(orgIn.materials_links) ? orgIn.materials_links : []
        })
        .select('id')
        .single();

      if (orgErr || !createdOrg) {
        throw new Error(orgErr?.message || 'Failed to create organization');
      }

      const locIdMap = new Map<string, string>();
      const insertedLocIds: string[] = [];
      for (const l of locsIn) {
        const zip = String(l.zip_code || '32159');
        const geo = await resolveZipCoordinatesAsync(zip);
        const { data: insLoc } = await supabase
          .from('practice_locations')
          .insert({
            organization_id: createdOrg.id,
            name: String(l.name || 'Main office'),
            address: String(l.address || ''),
            zip_code: zip,
            phone: l.phone ? String(l.phone) : null,
            active: l.active !== false,
            latitude: geo?.lat ?? null,
            longitude: geo?.lng ?? null,
            appointment_clinician_policy: 'different_allowed'
          })
          .select('id')
          .single();
        if (insLoc?.id) {
          if (l.id) locIdMap.set(String(l.id), String(insLoc.id));
          insertedLocIds.push(String(insLoc.id));
        }
      }

      for (const c of clinsIn) {
        const zip = String(c.zip_code || locsIn[0]?.zip_code || '32159');
        const geo = await resolveZipCoordinatesAsync(zip);
        const { data: insDerm } = await supabase
          .from('dermatologists')
          .insert({
            name: String(c.name || 'Clinician'),
            email: c.email ? String(c.email).toLowerCase() : null,
            pending_email: Boolean(c.pending_email || !c.email),
            account_type: 'practice',
            organization_id: createdOrg.id,
            clinical_role: String(c.clinical_role || 'physician'),
            credentials: c.credentials ? String(c.credentials) : null,
            npi_number: c.npi_number ? String(c.npi_number) : null,
            license_number: c.license_number ? String(c.license_number) : null,
            phone: c.phone ? String(c.phone) : null,
            office_address: String(c.office_address || orgIn.address || ''),
            zip_code: zip,
            latitude: geo?.lat ?? null,
            longitude: geo?.lng ?? null,
            approved: true,
            accepting_submissions: true
          })
          .select('id')
          .single();

        if (insDerm?.id && insertedLocIds.length > 0) {
          await supabase.from('dermatologist_locations').insert(
            insertedLocIds.map((lid) => ({
              dermatologist_id: insDerm.id,
              location_id: lid
            }))
          );
        }
      }
      extraResult.organizationId = createdOrg.id;
    } else if (action === 'add_clinician') {
      const dermIn = (body.derm || {}) as Record<string, unknown>;
      const locationIds = Array.isArray(body.locationIds) ? (body.locationIds as string[]) : [];
      const zip = String(dermIn.zip_code || '32159');
      const geo = await resolveZipCoordinatesAsync(zip);
      const { data: insDerm, error: dErr } = await supabase
        .from('dermatologists')
        .insert({
          name: String(dermIn.name || 'Clinician'),
          email: dermIn.email ? String(dermIn.email).toLowerCase() : null,
          pending_email: Boolean(dermIn.pending_email || !dermIn.email),
          account_type: dermIn.organization_id ? 'practice' : 'individual',
          organization_id: dermIn.organization_id ? String(dermIn.organization_id) : null,
          clinical_role: String(dermIn.clinical_role || 'physician'),
          credentials: dermIn.credentials ? String(dermIn.credentials) : null,
          npi_number: dermIn.npi_number ? String(dermIn.npi_number) : null,
          license_number: dermIn.license_number ? String(dermIn.license_number) : null,
          phone: dermIn.phone ? String(dermIn.phone) : null,
          office_address: dermIn.office_address ? String(dermIn.office_address) : null,
          zip_code: zip,
          latitude: geo?.lat ?? null,
          longitude: geo?.lng ?? null,
          approved: true,
          accepting_submissions: true
        })
        .select('id')
        .single();
      if (dErr || !insDerm) throw new Error(dErr?.message || 'Failed to add clinician');

      if (locationIds.length > 0) {
        await supabase.from('dermatologist_locations').insert(
          locationIds.map((lid) => ({ dermatologist_id: insDerm.id, location_id: lid }))
        );
      }
    } else if (action === 'upsert_location') {
      const orgId = String(body.orgId || '').trim();
      const locationId = body.locationId && body.locationId !== 'new' ? String(body.locationId).trim() : null;
      const draft = (body.draft || {}) as Record<string, unknown>;
      const zip = String(draft.zip_code || '32159');
      const geo = await resolveZipCoordinatesAsync(zip);
      const payload = {
        organization_id: orgId,
        name: String(draft.name || 'Main office'),
        address: String(draft.address || ''),
        zip_code: zip,
        phone: draft.phone ? String(draft.phone) : null,
        latitude: geo?.lat ?? null,
        longitude: geo?.lng ?? null
      };
      if (locationId) {
        await supabase.from('practice_locations').update(payload).eq('id', locationId);
      } else {
        await supabase.from('practice_locations').insert({ ...payload, active: true });
      }
    } else if (action === 'update_location') {
      const locationId = String(body.locationId || '').trim();
      const patch = (body.patch || {}) as Record<string, unknown>;
      const dbPatch: Record<string, unknown> = {};
      const allowed = [
        'active',
        'appointment_clinician_policy',
        'designated_appointment_clinicians',
        'customer_service_email',
        'booking_link_in_person',
        'booking_link_telehealth',
        'service_zips'
      ];
      for (const k of allowed) {
        if (patch[k] !== undefined) dbPatch[k] = patch[k];
      }
      if (Object.keys(dbPatch).length > 0) {
        await supabase.from('practice_locations').update(dbPatch).eq('id', locationId);
      }
    } else if (action === 'delete_location') {
      const locationId = String(body.locationId || '').trim();
      await supabase.from('dermatologist_locations').delete().eq('location_id', locationId);
      await supabase.from('practice_locations').delete().eq('id', locationId);
    } else if (action === 'toggle_location_clinician') {
      const locationId = String(body.locationId || '').trim();
      const dermId = String(body.dermId || '').trim();
      if (body.checked) {
        await supabase
          .from('dermatologist_locations')
          .upsert({ location_id: locationId, dermatologist_id: dermId }, { onConflict: 'dermatologist_id,location_id' });
      } else {
        await supabase
          .from('dermatologist_locations')
          .delete()
          .eq('location_id', locationId)
          .eq('dermatologist_id', dermId);
      }
    } else if (action === 'add_ops_account') {
      const orgId = String(body.orgId || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || 'Practice Operations').trim();
      const tempPassword = String(body.tempPassword || crypto.randomBytes(8).toString('hex') + 'A1!');
      if (!email) return res.status(400).json({ ok: false, error: 'Email required' });
      const { data: created, error: cErr } = await supabase.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { name }
      });
      if (cErr || !created?.user?.id) throw new Error(cErr?.message || 'Unable to create operations login');
      await supabase.from('profiles').upsert({
        id: created.user.id,
        role: 'practice_admin',
        must_change_password: true,
        updated_at: new Date().toISOString()
      });
      if (orgId) {
        await supabase
          .from('organizations')
          .update({ admin_user_id: created.user.id })
          .eq('id', orgId)
          .is('admin_user_id', null);
      }
      extraResult = { email, tempPassword };
    } else if (action === 'save_settings') {
      const rowsToUpsert: Array<{ key: string; value: string; updated_at: string }> = [];
      const nowIso = new Date().toISOString();
      if (typeof body.demoMode === 'boolean') {
        setDemoMode(body.demoMode);
        rowsToUpsert.push({ key: 'demo_mode', value: body.demoMode ? 'true' : 'false', updated_at: nowIso });
      }
      if (body.settings && typeof body.settings === 'object') {
        const s = body.settings as Record<string, unknown>;
        for (const k of [
          'assignment_radius_miles',
          'assignment_strategy',
          'max_active_cases',
          'workload_weight',
          'review_time_limit_bdays'
        ]) {
          if (s[k] !== undefined) {
            rowsToUpsert.push({ key: k, value: String(s[k]), updated_at: nowIso });
          }
        }
      }
      if (rowsToUpsert.length > 0) {
        await supabase.from('admin_settings').upsert(rowsToUpsert, { onConflict: 'key' });
      }
    } else {
      return res.status(400).json({ ok: false, error: `Unknown admin action: ${action}` });
    }

    const state = await loadFullAdminSnapshot();
    return res.status(200).json({ ok: true, state, ...extraResult });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Admin action failed'
    });
  }
}
