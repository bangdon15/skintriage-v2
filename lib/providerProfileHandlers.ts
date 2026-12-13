import type { ApiRequest, ApiResponse } from './httpTypes';
import { getSupabaseAdmin } from './supabaseServer';
import { parseJsonRequestBody, verifyProviderAccess } from './providerHandlers';
import {
  computeBusinessSla,
  ensureClinicianAndOrgRecords,
  generateJoinCode,
  normalizeAcceptanceLog,
  normalizeBusinessHours,
  normalizeImpressionTemplates,
  normalizeMaterials,
  parseZipList
} from './providerConfig';
import { resolveZipCoordinatesAsync } from './zipGeo';

async function loadOrganizationLocations(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  organizationId: string
) {
  const { data: locRows } = await supabase
    .from('practice_locations')
    .select('*')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: true });

  const locIds = (locRows || []).map((l) => String(l.id));
  const assignmentsMap = new Map<string, string[]>();

  if (locIds.length > 0) {
    const { data: links } = await supabase
      .from('dermatologist_locations')
      .select('location_id, dermatologist_id')
      .in('location_id', locIds);
    for (const link of links || []) {
      const lid = String(link.location_id);
      const arr = assignmentsMap.get(lid) || [];
      arr.push(String(link.dermatologist_id));
      assignmentsMap.set(lid, arr);
    }
  }

  return (locRows || []).map((loc) => ({
    id: String(loc.id),
    organizationId: String(loc.organization_id),
    name: String(loc.name || 'Main office'),
    address: String(loc.address || ''),
    zipCode: String(loc.zip_code || ''),
    phone: (loc.phone as string | null) || '',
    active: Boolean(loc.active),
    customerServiceEmail: (loc.customer_service_email as string | null) || '',
    bookingLinkInPerson: (loc.booking_link_in_person as string | null) || '',
    bookingLinkTelehealth: (loc.booking_link_telehealth as string | null) || '',
    serviceZips: Array.isArray(loc.service_zips) ? (loc.service_zips as string[]) : [],
    appointmentClinicianPolicy: String(loc.appointment_clinician_policy || 'different_allowed'),
    designatedAppointmentClinicians: (loc.designated_appointment_clinicians as string | null) || '',
    assignedDermIds: assignmentsMap.get(String(loc.id)) || []
  }));
}

/**
 * GET / POST /api/provider/profile
 * Full Clinician Profile self-service settings:
 * Contact Info, Credentials/NPI, Versioned Clinical Impression Templates + Acceptance Log,
 * Practice Booking & Materials, Office & Practice Locations, Daily Business Hours,
 * Insurance Accepted, and Email Alerts.
 */
export async function handleProviderProfile(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const provider = await verifyProviderAccess(req, res);
  if (!provider) return;

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ ok: false, error: 'Database not configured' });

  let derm: Record<string, unknown>;
  let org: Record<string, unknown>;
  try {
    const provisioned = await ensureClinicianAndOrgRecords(supabase, provider.userId, provider.email);
    derm = provisioned.derm;
    org = provisioned.org;
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to load provider profile'
    });
  }

  if (req.method === 'POST') {
    const body = await parseJsonRequestBody(req);
    const section = typeof body.section === 'string' ? body.section : 'all';

    const dermPatch: Record<string, unknown> = {};
    const orgPatch: Record<string, unknown> = {};

    if (section === 'clinician' || section === 'all') {
      if (typeof body.name === 'string' && body.name.trim()) dermPatch.name = body.name.trim().slice(0, 140);
      if (typeof body.licenseNumber === 'string') dermPatch.license_number = body.licenseNumber.trim().slice(0, 80);
      if (typeof body.phone === 'string') dermPatch.phone = body.phone.trim().slice(0, 40);
      if (typeof body.clinicalRole === 'string' && ['physician', 'physician_assistant', 'nurse_practitioner'].includes(body.clinicalRole)) {
        dermPatch.clinical_role = body.clinicalRole;
      }
      if (typeof body.credentials === 'string') dermPatch.credentials = body.credentials.trim().slice(0, 120);
      if (typeof body.npiNumber === 'string') dermPatch.npi_number = body.npiNumber.trim().slice(0, 40);
      if (typeof body.avatarUrl === 'string') dermPatch.avatar_url = body.avatarUrl.trim().slice(0, 500);
      if (typeof body.officeAddress === 'string') dermPatch.office_address = body.officeAddress.trim().slice(0, 240);
      if (typeof body.zipCode === 'string') {
        const nextZip = body.zipCode.trim().slice(0, 15);
        dermPatch.zip_code = nextZip;
        const geo = await resolveZipCoordinatesAsync(nextZip);
        if (geo) {
          dermPatch.latitude = geo.lat;
          dermPatch.longitude = geo.lng;
        }
      }
    }

    if (section === 'templates' || section === 'all') {
      if (Array.isArray(body.impressionTemplates) && body.impressionTemplates.length > 0) {
        const cleanedTemplates = normalizeImpressionTemplates(body.impressionTemplates);
        const currentVersion = Number(derm.template_version) || 1;
        const nextVersion = body.incrementTemplateVersion ? currentVersion + 1 : currentVersion;
        const currentLog = normalizeAcceptanceLog(
          derm.template_acceptance_log,
          currentVersion,
          derm.created_at as string | null,
          derm.name as string | null
        );
        const actorName =
          (typeof dermPatch.name === 'string' && dermPatch.name) ||
          String(derm.name || provider.email || 'Clinician');
        const nextLog = body.incrementTemplateVersion
          ? [
              {
                version: nextVersion,
                acceptedAt: new Date().toISOString(),
                acceptedBy: actorName
              },
              ...currentLog
            ].slice(0, 20)
          : currentLog;

        dermPatch.impression_templates = cleanedTemplates;
        dermPatch.template_version = nextVersion;
        dermPatch.template_acceptance_log = nextLog;
      }
    }

    if (section === 'practice_settings' || section === 'all') {
      if (typeof body.customerServiceEmail === 'string') {
        const val = body.customerServiceEmail.trim().slice(0, 160);
        dermPatch.customer_service_email = val || null;
        orgPatch.customer_service_email = val || null;
      }
      if (typeof body.bookingLinkInPerson === 'string') {
        const val = body.bookingLinkInPerson.trim().slice(0, 500);
        dermPatch.booking_link_in_person = val || null;
        orgPatch.booking_link_in_person = val || null;
      }
      if (typeof body.bookingLinkTelehealth === 'string') {
        const val = body.bookingLinkTelehealth.trim().slice(0, 500);
        dermPatch.booking_link_telehealth = val || null;
        orgPatch.booking_link_telehealth = val || null;
      }
      if (body.serviceZips !== undefined) {
        const zips = parseZipList(body.serviceZips);
        dermPatch.service_zips = zips;
        orgPatch.service_zips = zips;
      }
      if (Array.isArray(body.materialsLinks)) {
        const mats = normalizeMaterials(body.materialsLinks);
        dermPatch.materials_links = mats;
        orgPatch.materials_links = mats;
      }
    }

    if (section === 'hours_insurance_alerts' || section === 'all') {
      if (body.businessHoursSchedule && typeof body.businessHoursSchedule === 'object') {
        const schedule = normalizeBusinessHours(body.businessHoursSchedule);
        dermPatch.business_hours_schedule = schedule;
        const enabledDays = Object.entries(schedule)
          .filter(([, cfg]) => cfg.enabled)
          .map(([day]) => day.charAt(0).toUpperCase() + day.slice(1));
        dermPatch.business_days = enabledDays;
        const firstEnabled = Object.values(schedule).find((cfg) => cfg.enabled);
        if (firstEnabled) {
          dermPatch.business_hours_start = firstEnabled.start;
          dermPatch.business_hours_end = firstEnabled.end;
        }
      }
      if (Array.isArray(body.insuranceAccepted)) {
        dermPatch.insurance_accepted = Array.from(
          new Set(
            body.insuranceAccepted
              .map((v) => String(v || '').trim().slice(0, 80))
              .filter(Boolean)
          )
        );
      }
      if (typeof body.emailAlertsEnabled === 'boolean') {
        dermPatch.email_alerts_enabled = body.emailAlertsEnabled;
      }
    }

    if (Object.keys(dermPatch).length > 0) {
      const { data: updatedDerm, error: dErr } = await supabase
        .from('dermatologists')
        .update(dermPatch)
        .eq('id', derm.id)
        .select('*')
        .single();
      if (dErr) {
        return res.status(500).json({ ok: false, error: dErr.message });
      }
      if (updatedDerm) derm = updatedDerm as Record<string, unknown>;
    }

    if (Object.keys(orgPatch).length > 0 && org?.id) {
      const { data: updatedOrg } = await supabase
        .from('organizations')
        .update(orgPatch)
        .eq('id', org.id)
        .select('*')
        .single();
      if (updatedOrg) org = updatedOrg as Record<string, unknown>;
    }
  }

  const orgId = String(org.id);
  const [locations, teamRes] = await Promise.all([
    loadOrganizationLocations(supabase, orgId),
    supabase
      .from('dermatologists')
      .select('id, name, email, clinical_role, credentials')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: true })
  ]);

  const templateVersion = Number(derm.template_version) || 1;
  const orgMaterials = normalizeMaterials(org.materials_links);
  const dermMaterials = normalizeMaterials(derm.materials_links);

  return res.status(200).json({
    ok: true,
    profile: {
      id: String(derm.id),
      userId: provider.userId,
      name: String(derm.name || ''),
      email: String(derm.email || provider.email || ''),
      licenseNumber: (derm.license_number as string | null) || '',
      phone: (derm.phone as string | null) || '',
      clinicalRole: String(derm.clinical_role || 'physician'),
      credentials: (derm.credentials as string | null) || '',
      npiNumber: (derm.npi_number as string | null) || '',
      avatarUrl: (derm.avatar_url as string | null) || '',
      officeAddress: (derm.office_address as string | null) || '',
      zipCode: (derm.zip_code as string | null) || '',
      businessHoursSchedule: normalizeBusinessHours(derm.business_hours_schedule),
      insuranceAccepted: Array.isArray(derm.insurance_accepted)
        ? (derm.insurance_accepted as string[])
        : [],
      emailAlertsEnabled:
        typeof derm.email_alerts_enabled === 'boolean' ? derm.email_alerts_enabled : true,
      impressionTemplates: normalizeImpressionTemplates(derm.impression_templates),
      templateVersion,
      templateAcceptanceLog: normalizeAcceptanceLog(
        derm.template_acceptance_log,
        templateVersion,
        derm.created_at as string | null,
        derm.name as string | null
      ),
      customerServiceEmail:
        (derm.customer_service_email as string | null) ||
        (org.customer_service_email as string | null) ||
        '',
      bookingLinkInPerson:
        (derm.booking_link_in_person as string | null) ||
        (org.booking_link_in_person as string | null) ||
        '',
      bookingLinkTelehealth:
        (derm.booking_link_telehealth as string | null) ||
        (org.booking_link_telehealth as string | null) ||
        '',
      serviceZips:
        Array.isArray(derm.service_zips) && (derm.service_zips as string[]).length > 0
          ? (derm.service_zips as string[])
          : Array.isArray(org.service_zips)
            ? (org.service_zips as string[])
            : [],
      materialsLinks: dermMaterials.length > 0 ? dermMaterials : orgMaterials,
      organizationId: orgId,
      organizationName: String(org.name || ''),
      createdAt: String(derm.created_at || '')
    },
    locations,
    teamMembers: (teamRes.data || []).map((t) => ({
      id: String(t.id),
      name: String(t.name || ''),
      email: (t.email as string | null) || '',
      clinicalRole: String(t.clinical_role || 'physician'),
      credentials: (t.credentials as string | null) || ''
    }))
  });
}

/**
 * GET / POST /api/provider/company
 * Practice / Company Management Portal (Submissions + Reassign, Analytics, Per-Derm, Team & Locations).
 */
export async function handleProviderCompany(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const provider = await verifyProviderAccess(req, res);
  if (!provider) return;

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ ok: false, error: 'Database not configured' });

  let derm: Record<string, unknown>;
  let org: Record<string, unknown>;
  try {
    const provisioned = await ensureClinicianAndOrgRecords(supabase, provider.userId, provider.email);
    derm = provisioned.derm;
    org = provisioned.org;
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to load company portal'
    });
  }

  const orgId = String(org.id);

  if (req.method === 'POST') {
    const body = await parseJsonRequestBody(req);
    const action = typeof body.action === 'string' ? body.action.trim() : '';

    if (action === 'update_org') {
      const patch: Record<string, unknown> = {};
      if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim().slice(0, 140);
      if (typeof body.address === 'string') patch.address = body.address.trim().slice(0, 240);
      if (typeof body.allowedDomain === 'string') {
        const cleaned = body.allowedDomain.trim().toLowerCase().replace(/^@+/, '');
        patch.allowed_domain = cleaned || null;
      }
      if (
        typeof body.resultContactMode === 'string' &&
        ['reviewer_phone', 'practice_email', 'office_phone', 'custom'].includes(body.resultContactMode)
      ) {
        patch.result_contact_mode = body.resultContactMode;
      }
      if (typeof body.resultContactCustom === 'string') {
        patch.result_contact_custom = body.resultContactCustom.trim().slice(0, 180) || null;
      }
      if (typeof body.customerServiceEmail === 'string') {
        patch.customer_service_email = body.customerServiceEmail.trim().slice(0, 160) || null;
      }
      if (typeof body.bookingLinkInPerson === 'string') {
        patch.booking_link_in_person = body.bookingLinkInPerson.trim().slice(0, 500) || null;
      }
      if (typeof body.bookingLinkTelehealth === 'string') {
        patch.booking_link_telehealth = body.bookingLinkTelehealth.trim().slice(0, 500) || null;
      }
      if (body.serviceZips !== undefined) {
        patch.service_zips = parseZipList(body.serviceZips);
      }
      if (Array.isArray(body.materialsLinks)) {
        patch.materials_links = normalizeMaterials(body.materialsLinks);
      }
      if (body.regenerateJoinCode) {
        patch.join_code = generateJoinCode();
      }

      if (Object.keys(patch).length > 0) {
        const { data: updatedOrg, error: oErr } = await supabase
          .from('organizations')
          .update(patch)
          .eq('id', orgId)
          .select('*')
          .single();
        if (oErr) return res.status(500).json({ ok: false, error: oErr.message });
        if (updatedOrg) org = updatedOrg as Record<string, unknown>;
      }
    } else if (action === 'save_location') {
      const locationId = typeof body.locationId === 'string' && body.locationId.trim() ? body.locationId.trim() : null;
      const locZip =
        typeof body.zipCode === 'string' && body.zipCode.trim()
          ? body.zipCode.trim().slice(0, 15)
          : '32159';
      const locGeo = await resolveZipCoordinatesAsync(locZip);
      const locPayload: Record<string, unknown> = {
        organization_id: orgId,
        name: typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 120) : 'Main office',
        address: typeof body.address === 'string' ? body.address.trim().slice(0, 240) : '',
        zip_code: locZip,
        ...(locGeo ? { latitude: locGeo.lat, longitude: locGeo.lng } : {}),
        phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) || null : null,
        active: typeof body.active === 'boolean' ? body.active : true,
        customer_service_email:
          typeof body.customerServiceEmail === 'string'
            ? body.customerServiceEmail.trim().slice(0, 160) || null
            : null,
        booking_link_in_person:
          typeof body.bookingLinkInPerson === 'string'
            ? body.bookingLinkInPerson.trim().slice(0, 500) || null
            : null,
        booking_link_telehealth:
          typeof body.bookingLinkTelehealth === 'string'
            ? body.bookingLinkTelehealth.trim().slice(0, 500) || null
            : null,
        service_zips: parseZipList(body.serviceZips),
        appointment_clinician_policy:
          body.appointmentClinicianPolicy === 'same_reviewer_only'
            ? 'same_reviewer_only'
            : 'different_allowed',
        designated_appointment_clinicians:
          typeof body.designatedAppointmentClinicians === 'string'
            ? body.designatedAppointmentClinicians.trim().slice(0, 200) || null
            : null
      };

      let savedLocId = locationId;
      if (locationId) {
        const { error: uErr } = await supabase
          .from('practice_locations')
          .update(locPayload)
          .eq('id', locationId)
          .eq('organization_id', orgId);
        if (uErr) return res.status(500).json({ ok: false, error: uErr.message });
      } else {
        const { data: inserted, error: iErr } = await supabase
          .from('practice_locations')
          .insert(locPayload)
          .select('id')
          .single();
        if (iErr || !inserted) return res.status(500).json({ ok: false, error: iErr?.message || 'Insert failed' });
        savedLocId = String(inserted.id);
      }

      if (savedLocId && Array.isArray(body.assignedDermIds)) {
        const assignedIds = Array.from(
          new Set(body.assignedDermIds.map((v) => String(v || '').trim()).filter(Boolean))
        );
        await supabase.from('dermatologist_locations').delete().eq('location_id', savedLocId);
        if (assignedIds.length > 0) {
          await supabase.from('dermatologist_locations').insert(
            assignedIds.map((dermatologistId) => ({
              location_id: savedLocId,
              dermatologist_id: dermatologistId
            }))
          );
        }
      }
    } else if (action === 'delete_location') {
      const locationId = typeof body.locationId === 'string' ? body.locationId.trim() : '';
      if (!locationId) return res.status(400).json({ ok: false, error: 'locationId required' });
      const { error: delErr } = await supabase
        .from('practice_locations')
        .delete()
        .eq('id', locationId)
        .eq('organization_id', orgId);
      if (delErr) return res.status(500).json({ ok: false, error: delErr.message });
    } else if (action === 'add_clinician') {
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 140) : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 180) : '';
      if (!name) return res.status(400).json({ ok: false, error: 'Clinician name is required' });

      const { error: addErr } = await supabase.from('dermatologists').insert({
        name,
        email: email || null,
        pending_email: Boolean(email),
        account_type: 'practice',
        organization_id: orgId,
        clinical_role:
          typeof body.clinicalRole === 'string' &&
          ['physician', 'physician_assistant', 'nurse_practitioner'].includes(body.clinicalRole)
            ? body.clinicalRole
            : 'physician',
        credentials: typeof body.credentials === 'string' ? body.credentials.trim().slice(0, 120) || null : null,
        npi_number: typeof body.npiNumber === 'string' ? body.npiNumber.trim().slice(0, 40) || null : null,
        license_number: typeof body.licenseNumber === 'string' ? body.licenseNumber.trim().slice(0, 80) || null : null,
        phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) || null : null,
        office_address: (org.address as string) || null,
        approved: true,
        accepting_submissions: true
      });
      if (addErr) return res.status(500).json({ ok: false, error: addErr.message });
    } else if (action === 'update_clinician') {
      const clinicianId = typeof body.clinicianId === 'string' ? body.clinicianId.trim() : '';
      if (!clinicianId) return res.status(400).json({ ok: false, error: 'clinicianId required' });
      const cPatch: Record<string, unknown> = {};
      if (typeof body.name === 'string' && body.name.trim()) cPatch.name = body.name.trim().slice(0, 140);
      if (
        typeof body.clinicalRole === 'string' &&
        ['physician', 'physician_assistant', 'nurse_practitioner'].includes(body.clinicalRole)
      ) {
        cPatch.clinical_role = body.clinicalRole;
      }
      if (typeof body.credentials === 'string') cPatch.credentials = body.credentials.trim().slice(0, 120) || null;
      if (typeof body.npiNumber === 'string') cPatch.npi_number = body.npiNumber.trim().slice(0, 40) || null;
      if (typeof body.avatarUrl === 'string') cPatch.avatar_url = body.avatarUrl.trim().slice(0, 500) || null;
      if (typeof body.licenseNumber === 'string') cPatch.license_number = body.licenseNumber.trim().slice(0, 80) || null;
      if (typeof body.acceptingSubmissions === 'boolean') cPatch.accepting_submissions = body.acceptingSubmissions;

      if (Object.keys(cPatch).length > 0) {
        const { error: upErr } = await supabase
          .from('dermatologists')
          .update(cPatch)
          .eq('id', clinicianId)
          .eq('organization_id', orgId);
        if (upErr) return res.status(500).json({ ok: false, error: upErr.message });
      }
    } else if (action === 'remove_clinician') {
      const clinicianId = typeof body.clinicianId === 'string' ? body.clinicianId.trim() : '';
      if (!clinicianId) return res.status(400).json({ ok: false, error: 'clinicianId required' });
      if (clinicianId === String(derm.id)) {
        return res.status(400).json({ ok: false, error: 'You cannot remove your own active clinician profile.' });
      }
      const { error: rmErr } = await supabase
        .from('dermatologists')
        .delete()
        .eq('id', clinicianId)
        .eq('organization_id', orgId);
      if (rmErr) return res.status(500).json({ ok: false, error: rmErr.message });
    } else if (action === 'reassign_case') {
      const trackingId =
        typeof body.trackingId === 'string' ? body.trackingId.trim().toUpperCase() : '';
      const assignedDermId =
        typeof body.assignedDermId === 'string' && body.assignedDermId.trim()
          ? body.assignedDermId.trim()
          : null;
      const assignedLocationId =
        typeof body.assignedLocationId === 'string' && body.assignedLocationId.trim()
          ? body.assignedLocationId.trim()
          : undefined;

      if (!trackingId) return res.status(400).json({ ok: false, error: 'trackingId required' });
      const subPatch: Record<string, unknown> = {
        assigned_derm_id: assignedDermId,
        updated_at: new Date().toISOString()
      };
      if (assignedLocationId !== undefined) {
        subPatch.assigned_location_id = assignedLocationId || null;
      }
      const { error: rErr } = await supabase
        .from('submissions')
        .update(subPatch)
        .eq('tracking_id', trackingId);
      if (rErr) return res.status(500).json({ ok: false, error: rErr.message });
    } else {
      return res.status(400).json({ ok: false, error: `Unknown company action: ${action}` });
    }
  }

  // Build full Company payload (Organization + Team + Locations + Queue + Analytics + Per-Derm)
  const [teamRes, locations, slaRes] = await Promise.all([
    supabase
      .from('dermatologists')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: true }),
    loadOrganizationLocations(supabase, orgId),
    supabase
      .from('admin_settings')
      .select('value')
      .eq('key', 'review_time_limit_bdays')
      .maybeSingle()
  ]);

  const teamRows = (teamRes.data || []) as Array<Record<string, unknown>>;
  const teamIds = teamRows.map((t) => String(t.id));
  const locMap = new Map(locations.map((l) => [l.id, l.name]));
  const teamNameMap = new Map(teamRows.map((t) => [String(t.id), String(t.name || 'Clinician')]));
  const slaBusinessDays = Math.max(1, Number.parseInt(String(slaRes.data?.value || '2'), 10) || 2);
  const schedule = normalizeBusinessHours(derm.business_hours_schedule);

  let subQuery = supabase
    .from('submissions')
    .select(
      'id, tracking_id, status, assessment, triage_category, assigned_derm_id, assigned_location_id, zip_prefix, created_at, reviewed_at, is_retake, contact_status'
    )
    .order('created_at', { ascending: false })
    .limit(150);

  if (provider.role !== 'admin' && teamIds.length > 0) {
    subQuery = subQuery.or(`assigned_derm_id.in.(${teamIds.join(',')}),assigned_derm_id.is.null`);
  }

  const { data: subRows } = await subQuery;
  const rows = (subRows || []) as Array<Record<string, unknown>>;

  // Per-clinician performance counters
  const statsByDerm = new Map<
    string,
    { id: string; name: string; assigned: number; pending: number; reviewed: number; retake: number }
  >();
  for (const t of teamRows) {
    statsByDerm.set(String(t.id), {
      id: String(t.id),
      name: String(t.name || 'Clinician'),
      assigned: 0,
      pending: 0,
      reviewed: 0,
      retake: 0
    });
  }

  let pendingCount = 0;
  let awaitingRetakeCount = 0;
  let reviewedCount = 0;
  let overdueCount = 0;

  const submissions = rows.map((row) => {
    const status = String(row.status || 'pending');
    const createdAt = String(row.created_at || '');
    const sla = computeBusinessSla(createdAt, schedule, slaBusinessDays);
    const isOverdue = status !== 'reviewed' && sla.isOverdue;

    if (status === 'reviewed') reviewedCount++;
    else if (status === 'do_over') awaitingRetakeCount++;
    else pendingCount++;
    if (isOverdue) overdueCount++;

    const assignedId = (row.assigned_derm_id as string | null) || null;
    if (assignedId && statsByDerm.has(assignedId)) {
      const s = statsByDerm.get(assignedId)!;
      s.assigned++;
      if (status === 'reviewed') s.reviewed++;
      else if (status === 'do_over') s.retake++;
      else s.pending++;
    }

    return {
      id: String(row.id),
      trackingId: String(row.tracking_id || ''),
      status,
      assessment: (row.assessment as string | null) || null,
      triageCategory: (row.triage_category as string | null) || null,
      assignedDermId: assignedId,
      assignedDermName: assignedId ? teamNameMap.get(assignedId) || 'Assigned Clinician' : 'Unassigned Pool',
      assignedLocationId: (row.assigned_location_id as string | null) || null,
      assignedLocationName: row.assigned_location_id
        ? locMap.get(String(row.assigned_location_id)) || 'Main office'
        : locations[0]?.name || 'Main office',
      zipPrefix: (row.zip_prefix as string | null) || null,
      isRetake: Boolean(row.is_retake),
      contactStatus: String(row.contact_status || 'pending'),
      createdAt,
      reviewedAt: (row.reviewed_at as string | null) || null,
      elapsedLabel: sla.elapsedLabel,
      isOverdue
    };
  });

  return res.status(200).json({
    ok: true,
    currentDermId: String(derm.id),
    organization: {
      id: orgId,
      name: String(org.name || ''),
      address: String(org.address || ''),
      joinCode: String(org.join_code || ''),
      allowedDomain: (org.allowed_domain as string | null) || '',
      resultContactMode: String(org.result_contact_mode || 'reviewer_phone'),
      resultContactCustom: (org.result_contact_custom as string | null) || '',
      customerServiceEmail: (org.customer_service_email as string | null) || '',
      bookingLinkInPerson: (org.booking_link_in_person as string | null) || '',
      bookingLinkTelehealth: (org.booking_link_telehealth as string | null) || '',
      serviceZips: Array.isArray(org.service_zips) ? (org.service_zips as string[]) : [],
      materialsLinks: normalizeMaterials(org.materials_links),
      createdAt: String(org.created_at || '')
    },
    team: teamRows.map((t) => ({
      id: String(t.id),
      userId: (t.user_id as string | null) || null,
      name: String(t.name || ''),
      email: (t.email as string | null) || '',
      clinicalRole: String(t.clinical_role || 'physician'),
      credentials: (t.credentials as string | null) || '',
      npiNumber: (t.npi_number as string | null) || '',
      avatarUrl: (t.avatar_url as string | null) || '',
      licenseNumber: (t.license_number as string | null) || '',
      phone: (t.phone as string | null) || '',
      officeAddress: (t.office_address as string | null) || '',
      zipCode: (t.zip_code as string | null) || '',
      acceptingSubmissions: Boolean(t.accepting_submissions),
      createdAt: String(t.created_at || ''),
      stats: statsByDerm.get(String(t.id)) || { assigned: 0, pending: 0, reviewed: 0, retake: 0 }
    })),
    locations,
    submissions,
    analytics: {
      totalSubmissions: submissions.length,
      pending: pendingCount,
      awaitingRetake: awaitingRetakeCount,
      reviewed: reviewedCount,
      overdue: overdueCount,
      byClinician: Array.from(statsByDerm.values())
    }
  });
}
