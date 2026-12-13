import type { ApiRequest, ApiResponse } from './httpTypes';
import { getQueryStringParam } from './httpTypes';
import { getSupabaseAdmin } from './supabaseServer';
import { syncDemoModeFromDb } from './stripeConfig';
import { isDemoTestEmail } from './demoAccounts';
import { haversineMiles, resolveZipCoordinates, resolveZipCoordinatesAsync } from './zipGeo';

function isValidUsZipFormat(zip: string): boolean {
  if (!/^\d{5}$/.test(zip)) return false;
  const n = Number.parseInt(zip, 10);
  if (n < 501 || n > 99950) return false;
  if (/^(\d)\1{4}$/.test(zip) && zip !== '33333') return false;
  return true;
}

function readZipFromRequest(req: ApiRequest): string {
  const fromQuery = getQueryStringParam(req.query?.zip);
  if (fromQuery) return fromQuery.trim();
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    const body = req.body as Record<string, unknown>;
    if (typeof body.zip === 'string') return body.zip.trim();
    if (typeof body.zipCode === 'string') return body.zipCode.trim();
  }
  return '';
}

function normalizeZip5(raw?: unknown): string {
  return String(raw || '').replace(/\D/g, '').slice(0, 5);
}

/**
 * GET /api/check-zip?zip=32159  (or POST /api/check-zip { zip })
 * Live coverage check evaluated against:
 *   1. Explicit Service ZIPs on approved active practices, offices, or dermatologists
 *   2. Exact Office / Dermatologist ZIP code
 *   3. Distance <= Admin Settings Assignment Radius (miles) from any approved active dermatologist or office
 */
export async function handleCheckZip(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const zip = readZipFromRequest(req).replace(/\s+/g, '');
  if (!isValidUsZipFormat(zip)) {
    return res.status(200).json({
      ok: true,
      zip,
      validZip: false,
      available: false,
      reason: 'Please enter a valid 5-digit US ZIP code.'
    });
  }

  const targetGeo = await resolveZipCoordinatesAsync(zip);
  if (!targetGeo) {
    return res.status(200).json({
      ok: true,
      zip,
      validZip: false,
      available: false,
      reason: 'ZIP code not recognized. Please check and enter a valid 5-digit US ZIP code.'
    });
  }

  const locationLabel =
    targetGeo.city && targetGeo.state
      ? `${targetGeo.city}, ${targetGeo.state} (${zip})`
      : `ZIP ${zip}`;

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const fallbackAvailable = zip === '32159';
    return res.status(200).json({
      ok: true,
      zip,
      validZip: true,
      available: fallbackAvailable,
      city: targetGeo.city || '',
      state: targetGeo.state || '',
      locationLabel,
      matchType: fallbackAvailable ? 'exact_zip' : 'none',
      radiusMiles: 50
    });
  }

  const demoMode = await syncDemoModeFromDb();
  const [settingsRes, orgsRes, locsRes, dermsRes] = await Promise.all([
    supabase.from('admin_settings').select('key, value').eq('key', 'assignment_radius_miles').maybeSingle(),
    supabase.from('organizations').select('id, name, approved, accepting_submissions, service_zips'),
    supabase
      .from('practice_locations')
      .select('id, organization_id, name, zip_code, latitude, longitude, active, service_zips'),
    supabase
      .from('dermatologists')
      .select('id, organization_id, name, email, zip_code, latitude, longitude, approved, accepting_submissions, service_zips')
  ]);

  const radiusMiles = Math.max(
    1,
    Number.parseFloat(String(settingsRes.data?.value || '50')) || 50
  );

  const orgById = new Map(
    (orgsRes.data || []).map((o) => [
      String(o.id),
      {
        name: String(o.name || 'Practice'),
        approved: Boolean(o.approved),
        accepting: Boolean(o.accepting_submissions),
        serviceZips: Array.isArray(o.service_zips)
          ? (o.service_zips as string[]).map(normalizeZip5).filter(Boolean)
          : []
      }
    ])
  );

  // 1. Check explicit Service ZIPs on approved & accepting organizations
  for (const org of orgById.values()) {
    if (org.approved && org.accepting && org.serviceZips.includes(zip)) {
      return res.status(200).json({
        ok: true,
        zip,
        validZip: true,
        available: true,
        city: targetGeo.city || '',
        state: targetGeo.state || '',
        locationLabel,
        matchType: 'service_zip',
        radiusMiles,
        distanceMiles: 0,
        matchedSource: org.name
      });
    }
  }

  // Collect all approved active anchor points (dermatologists + active office locations)
  const anchors: Array<{
    name: string;
    zip: string;
    lat: number;
    lng: number;
    serviceZips: string[];
  }> = [];

  for (const loc of locsRes.data || []) {
    if (!loc.active) continue;
    const org = loc.organization_id ? orgById.get(String(loc.organization_id)) : undefined;
    if (org && (!org.approved || !org.accepting)) continue;
    const locZip = normalizeZip5(loc.zip_code);
    const sz = Array.isArray(loc.service_zips)
      ? (loc.service_zips as string[]).map(normalizeZip5).filter(Boolean)
      : [];
    if (locZip === zip || sz.includes(zip)) {
      return res.status(200).json({
        ok: true,
        zip,
        validZip: true,
        available: true,
        city: targetGeo.city || '',
        state: targetGeo.state || '',
        locationLabel,
        matchType: locZip === zip ? 'exact_zip' : 'service_zip',
        radiusMiles,
        distanceMiles: 0,
        matchedSource: org ? `${org.name} — ${String(loc.name || 'Office')}` : String(loc.name || 'Office')
      });
    }
    const geo =
      typeof loc.latitude === 'number' && typeof loc.longitude === 'number'
        ? { lat: loc.latitude, lng: loc.longitude }
        : resolveZipCoordinates(locZip);
    if (geo) {
      anchors.push({
        name: org ? `${org.name} — ${String(loc.name || 'Office')}` : String(loc.name || 'Office'),
        zip: locZip,
        lat: geo.lat,
        lng: geo.lng,
        serviceZips: sz
      });
    }
  }

  for (const d of dermsRes.data || []) {
    if (!d.approved || !d.accepting_submissions) continue;
    if (!demoMode && isDemoTestEmail(typeof d.email === 'string' ? d.email : null)) continue;
    const org = d.organization_id ? orgById.get(String(d.organization_id)) : undefined;
    if (org && (!org.approved || !org.accepting)) continue;
    const dZip = normalizeZip5(d.zip_code);
    const sz = Array.isArray(d.service_zips)
      ? (d.service_zips as string[]).map(normalizeZip5).filter(Boolean)
      : [];
    if (dZip === zip || sz.includes(zip)) {
      return res.status(200).json({
        ok: true,
        zip,
        validZip: true,
        available: true,
        city: targetGeo.city || '',
        state: targetGeo.state || '',
        locationLabel,
        matchType: dZip === zip ? 'exact_zip' : 'service_zip',
        radiusMiles,
        distanceMiles: 0,
        matchedSource: String(d.name || 'Licensed Provider')
      });
    }
    const geo =
      typeof d.latitude === 'number' && typeof d.longitude === 'number'
        ? { lat: d.latitude, lng: d.longitude }
        : resolveZipCoordinates(dZip);
    if (geo) {
      anchors.push({
        name: String(d.name || 'Licensed Provider'),
        zip: dZip,
        lat: geo.lat,
        lng: geo.lng,
        serviceZips: sz
      });
    }
  }

  // 2. Check Assignment Radius against all active anchors
  let closest: { miles: number; source: string } | null = null;
  for (const anchor of anchors) {
    const miles = haversineMiles(targetGeo.lat, targetGeo.lng, anchor.lat, anchor.lng);
    if (!closest || miles < closest.miles) {
      closest = { miles, source: anchor.name };
    }
  }

  if (closest && closest.miles <= radiusMiles) {
    return res.status(200).json({
      ok: true,
      zip,
      validZip: true,
      available: true,
      city: targetGeo.city || '',
      state: targetGeo.state || '',
      locationLabel,
      matchType: 'radius',
      radiusMiles,
      distanceMiles: closest.miles,
      matchedSource: closest.source
    });
  }

  return res.status(200).json({
    ok: true,
    zip,
    validZip: true,
    available: false,
    city: targetGeo.city || '',
    state: targetGeo.state || '',
    locationLabel,
    matchType: 'none',
    radiusMiles,
    nearestMiles: closest ? closest.miles : null
  });
}
