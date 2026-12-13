import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AdminCoveredZip,
  AdminDermatologist,
  AdminPracticeLocation,
  AdminSubmission
} from './adminData';
import { AdmSwitch } from './AdminShared';

interface AdminMapTabProps {
  active: boolean;
  dermatologists: AdminDermatologist[];
  locations?: AdminPracticeLocation[];
  submissions: AdminSubmission[];
  coveredZips?: AdminCoveredZip[];
  assignmentRadiusMiles?: number;
}

function escapePopupHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const AdminMapTab: React.FC<AdminMapTabProps> = ({
  active,
  dermatologists,
  locations = [],
  submissions,
  coveredZips = [],
  assignmentRadiusMiles = 50
}) => {
  const [showDerms, setShowDerms] = useState(true);
  const [showSubs, setShowSubs] = useState(true);
  const [zipFilter, setZipFilter] = useState('');
  const [testZip, setTestZip] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState<{
    tone: 'ok' | 'warn' | 'err';
    text: string;
  } | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const dermLayerRef = useRef<L.LayerGroup | null>(null);
  const subLayerRef = useRef<L.LayerGroup | null>(null);
  const redIconRef = useRef<L.Icon | null>(null);
  const lastBoundsPtsRef = useRef<L.LatLngExpression[]>([]);

  const recenterMap = useCallback(() => {
    if (!mapRef.current) return;
    mapRef.current.invalidateSize();
    if (lastBoundsPtsRef.current.length > 0) {
      mapRef.current.fitBounds(L.latLngBounds(lastBoundsPtsRef.current), {
        padding: [50, 50],
        maxZoom: 11
      });
    } else {
      mapRef.current.setView([39.8, -98.5], 4);
    }
  }, []);

  useEffect(() => {
    if (!active || !canvasRef.current) return;

    if (!redIconRef.current) {
      L.Icon.Default.mergeOptions({
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png'
      });
      redIconRef.current = L.icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
        iconRetinaUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
      });
    }

    if (!mapRef.current) {
      const map = L.map(canvasRef.current).setView([39.8, -98.5], 4);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);
      dermLayerRef.current = L.layerGroup().addTo(map);
      subLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
    }

    const t1 = window.setTimeout(() => mapRef.current?.invalidateSize(), 50);
    const t2 = window.setTimeout(() => recenterMap(), 220);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [active, recenterMap]);

  const plottedDerms = useMemo(
    () => dermatologists.filter((d) => d.latitude != null && d.longitude != null),
    [dermatologists]
  );
  const plottedSubs = useMemo(
    () => submissions.filter((s) => s.latitude != null && s.longitude != null),
    [submissions]
  );
  const plottedLocs = useMemo(
    () => locations.filter((l) => l.active && l.latitude != null && l.longitude != null),
    [locations]
  );
  const activeServiceZipPins = useMemo(
    () => coveredZips.filter((z) => z.source === 'service_zip' && z.active && z.lat != null && z.lng != null),
    [coveredZips]
  );

  const groupedCoveredZips = useMemo(() => {
    type GroupedZip = {
      zip: string;
      city: string;
      state: string;
      lat: number | null;
      lng: number | null;
      sources: Array<'office' | 'dermatologist' | 'service_zip'>;
      entities: string[];
      active: boolean;
    };

    const byZip = new Map<string, GroupedZip>();
    const sourceOrder: Record<'office' | 'dermatologist' | 'service_zip', number> = {
      office: 0,
      dermatologist: 1,
      service_zip: 2
    };

    for (const z of coveredZips) {
      let group = byZip.get(z.zip);
      if (!group) {
        group = {
          zip: z.zip,
          city: z.city || '',
          state: z.state || '',
          lat: z.lat ?? null,
          lng: z.lng ?? null,
          sources: [],
          entities: [],
          active: false
        };
        byZip.set(z.zip, group);
      }
      if (!group.city && z.city) group.city = z.city;
      if (!group.state && z.state) group.state = z.state;
      if (group.lat == null && z.lat != null) group.lat = z.lat;
      if (group.lng == null && z.lng != null) group.lng = z.lng;
      if (z.active) group.active = true;
      if (!group.sources.includes(z.source)) {
        group.sources.push(z.source);
        group.sources.sort((a, b) => sourceOrder[a] - sourceOrder[b]);
      }

      // Clean provider/practice name (strip " — Main office" and "(Solo)" suffixes so duplicates collapse cleanly)
      const baseName = String(z.entityName || '')
        .replace(/\s+[—–-]\s+Main office$/i, '')
        .replace(/\s*\(Solo\)$/i, '')
        .trim();
      if (baseName && !group.entities.includes(baseName)) {
        group.entities.push(baseName);
      }
    }

    return Array.from(byZip.values()).sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1;
      return a.zip.localeCompare(b.zip);
    });
  }, [coveredZips]);

  const uniqueActiveZipCount = useMemo(
    () => groupedCoveredZips.filter((z) => z.active).length,
    [groupedCoveredZips]
  );

  const filteredCoveredZips = useMemo(() => {
    const q = zipFilter.trim().toLowerCase();
    if (!q) return groupedCoveredZips;
    return groupedCoveredZips.filter((z) =>
      [z.zip, z.city, z.state, z.entities.join(' '), z.sources.join(' ')].some((v) =>
        String(v || '').toLowerCase().includes(q)
      )
    );
  }, [groupedCoveredZips, zipFilter]);

  const focusZipOnMap = (lat: number | null, lng: number | null) => {
    if (!mapRef.current || lat == null || lng == null) return;
    mapRef.current.setView([lat, lng], 10, { animate: true });
    canvasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleTestZip = async (e: React.FormEvent) => {
    e.preventDefault();
    const z = testZip.trim();
    if (!/^\d{5}$/.test(z)) {
      setTestResult({ tone: 'err', text: 'Enter a valid 5-digit US ZIP code (e.g. 32159).' });
      return;
    }
    setTestBusy(true);
    setTestResult(null);
    try {
      const resp = await fetch(`/api/check-zip?zip=${encodeURIComponent(z)}`);
      const data = await resp.json();
      if (!data?.ok || !data.validZip) {
        setTestResult({ tone: 'err', text: data?.reason || `ZIP ${z} was not recognized as a valid US ZIP code.` });
      } else if (data.available) {
        const via =
          data.matchType === 'service_zip'
            ? `Explicit Service ZIP (${data.matchedSource || 'Active Practice'})`
            : data.matchType === 'exact_zip'
              ? `Exact Office/Clinician ZIP (${data.matchedSource || 'Active Coverage'})`
              : `${data.distanceMiles} mi from ${data.matchedSource || 'active provider'} (within ${data.radiusMiles} mi radius)`;
        setTestResult({
          tone: 'ok',
          text: `✓ Covered: ${data.locationLabel} — ${via}. Consumers in ${z} can submit immediately.`
        });
      } else {
        const nearestNote =
          typeof data.nearestMiles === 'number'
            ? ` (nearest active provider is ${data.nearestMiles} mi away; limit is ${data.radiusMiles} mi)`
            : '';
        setTestResult({
          tone: 'warn',
          text: `Not covered yet: ${data.locationLabel}${nearestNote} — routes to Waitlist.`
        });
      }
    } catch {
      setTestResult({ tone: 'err', text: 'Could not reach ZIP coverage check right now.' });
    } finally {
      setTestBusy(false);
    }
  };

  useEffect(() => {
    if (!active || !mapRef.current || !dermLayerRef.current || !subLayerRef.current || !redIconRef.current) return;

    const counts: Record<string, number> = {};
    submissions.forEach((s) => {
      if (s.assigned_derm_id) counts[s.assigned_derm_id] = (counts[s.assigned_derm_id] || 0) + 1;
    });

    const radiusMeters = Math.max(5, Number(assignmentRadiusMiles) || 50) * 1609.34;

    dermLayerRef.current.clearLayers();
    if (showDerms) {
      const drawnCoords = new Set<string>();

      plottedDerms.forEach((g) => {
        const lat = g.latitude as number;
        const lng = g.longitude as number;
        drawnCoords.add(`${lat.toFixed(3)},${lng.toFixed(3)}`);

        L.circle([lat, lng], {
          radius: radiusMeters,
          color: 'hsl(205, 100%, 45%)',
          fillOpacity: 0.08,
          weight: 1.2
        }).addTo(dermLayerRef.current!);

        L.marker([lat, lng])
          .addTo(dermLayerRef.current!)
          .bindPopup(
            `<div style="font-size:13px;line-height:1.45">
              <p style="font-weight:700;margin:0 0 3px;color:#003858">${escapePopupHtml(g.name)}${g.credentials ? `, ${escapePopupHtml(g.credentials)}` : ''}</p>
              ${g.zip_code ? `<p style="margin:0">ZIP: ${escapePopupHtml(g.zip_code)}</p>` : ''}
              <p style="margin:0">Coverage radius: ${Math.round(Number(assignmentRadiusMiles) || 50)} mi</p>
              <p style="margin:0">Assigned cases: <strong>${counts[g.id] || 0}</strong></p>
            </div>`
          );
      });

      // Also plot any active practice locations that don't overlap a clinician pin directly
      plottedLocs.forEach((loc) => {
        const lat = loc.latitude as number;
        const lng = loc.longitude as number;
        const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
        if (drawnCoords.has(key)) return;
        drawnCoords.add(key);

        L.circle([lat, lng], {
          radius: radiusMeters,
          color: '#18B0B0',
          fillOpacity: 0.06,
          weight: 1
        }).addTo(dermLayerRef.current!);

        L.marker([lat, lng])
          .addTo(dermLayerRef.current!)
          .bindPopup(
            `<div style="font-size:13px;line-height:1.45">
              <p style="font-weight:700;margin:0 0 3px;color:#003858">${escapePopupHtml(loc.name)}</p>
              ${loc.address ? `<p style="margin:0">${escapePopupHtml(loc.address)}</p>` : ''}
              <p style="margin:0">ZIP: ${escapePopupHtml(loc.zip_code)}</p>
              ${loc.service_zips && loc.service_zips.length > 0 ? `<p style="margin:2px 0 0;color:#0F766E">Service ZIPs: ${escapePopupHtml(loc.service_zips.join(', '))}</p>` : ''}
            </div>`
          );
      });

      // Also plot explicit active Service ZIP codes that are distinct from existing clinician/office coordinates
      activeServiceZipPins.forEach((sz) => {
        const lat = sz.lat as number;
        const lng = sz.lng as number;
        const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
        if (drawnCoords.has(key)) return;
        drawnCoords.add(key);

        L.circle([lat, lng], {
          radius: 8046, // ~5 mile highlight marker for explicit service ZIP
          color: '#0F766E',
          dashArray: '5 5',
          fillOpacity: 0.1,
          weight: 1.4
        })
          .addTo(dermLayerRef.current!)
          .bindPopup(
            `<div style="font-size:13px;line-height:1.45">
              <p style="font-weight:700;margin:0 0 3px;color:#0F766E">Service ZIP ${escapePopupHtml(sz.zip)}</p>
              ${sz.city || sz.state ? `<p style="margin:0">${escapePopupHtml([sz.city, sz.state].filter(Boolean).join(', '))}</p>` : ''}
              <p style="margin:0">Covered by: ${escapePopupHtml(sz.entityName)}</p>
            </div>`
          );
      });
    }

    subLayerRef.current.clearLayers();
    if (showSubs) {
      plottedSubs.forEach((g) => {
        const lat = g.latitude as number;
        const lng = g.longitude as number;
        L.marker([lat, lng], { icon: redIconRef.current! })
          .addTo(subLayerRef.current!)
          .bindPopup(
            `<div style="font-size:13px;line-height:1.45">
              <p style="font-weight:700;margin:0 0 3px;color:#003858">Submission ${g.tracking_id ? `#${escapePopupHtml(g.tracking_id)}` : ''}</p>
              <p style="margin:0">Status: <strong>${escapePopupHtml(g.status)}</strong></p>
              ${g.zip_code ? `<p style="margin:0">Area ZIP: ${escapePopupHtml(g.zip_code)}</p>` : ''}
              <p style="margin:0;color:#64748B">${new Date(g.created_at).toLocaleDateString()}</p>
            </div>`
          );
      });
    }

    const pts: L.LatLngExpression[] = [];
    if (showDerms) {
      plottedDerms.forEach((d) => pts.push([d.latitude as number, d.longitude as number]));
      plottedLocs.forEach((l) => pts.push([l.latitude as number, l.longitude as number]));
      activeServiceZipPins.forEach((z) => pts.push([z.lat as number, z.lng as number]));
    }
    if (showSubs) {
      plottedSubs.forEach((s) => pts.push([s.latitude as number, s.longitude as number]));
    }
    lastBoundsPtsRef.current = pts;

    if (pts.length > 0) {
      mapRef.current.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 11 });
    } else {
      mapRef.current.setView([39.8, -98.5], 4);
    }
  }, [active, dermatologists, locations, submissions, showDerms, showSubs, assignmentRadiusMiles, plottedDerms, plottedLocs, plottedSubs, activeServiceZipPins]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="adm-map-toggles" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          <div className="adm-map-toggle-item">
            <AdmSwitch
              id="show-derms"
              checked={showDerms}
              label="Dermatologists"
              onToggle={() => setShowDerms((v) => !v)}
            />
            <span className="adm-dot" style={{ background: 'hsl(205, 100%, 45%)' }} />
            <label htmlFor="show-derms" style={{ fontSize: '0.875rem', cursor: 'pointer' }}>
              Dermatologists &amp; Offices ({plottedDerms.length})
            </label>
          </div>
          <div className="adm-map-toggle-item">
            <AdmSwitch
              id="show-subs"
              checked={showSubs}
              label="Submissions"
              onToggle={() => setShowSubs((v) => !v)}
            />
            <span className="adm-dot" style={{ background: 'hsl(0, 100%, 45%)' }} />
            <label htmlFor="show-subs" style={{ fontSize: '0.875rem', cursor: 'pointer' }}>
              Submissions ({plottedSubs.length})
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--adm-muted-fg)', fontWeight: 600 }}>
            Coverage Radius: {Math.round(Number(assignmentRadiusMiles) || 50)} mi
          </span>
          <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={recenterMap}>
            Recenter Map
          </button>
        </div>
      </div>
      <div ref={canvasRef} id="admin-map-canvas" style={{ minHeight: '520px', width: '100%' }} />

      {/* Covered ZIP Codes Directory + Live Coverage Tester */}
      <div className="adm-card" style={{ marginTop: '1rem' }}>
        <div
          className="adm-card-header"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}
        >
          <div>
            <h3 className="adm-card-title" style={{ fontSize: '1rem' }}>
              Configured Coverage ZIP Codes ({uniqueActiveZipCount} Active)
            </h3>
            <p className="adm-card-desc">
              Every ZIP listed as active below — plus any US ZIP within{' '}
              <strong>{Math.round(Number(assignmentRadiusMiles) || 50)} miles</strong> of an active clinician or office —
              is automatically accepted on the consumer screening page. Click a ZIP to zoom on the map.
            </p>
          </div>

          <form
            onSubmit={handleTestZip}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}
          >
            <input
              type="text"
              className="adm-input"
              inputMode="numeric"
              maxLength={5}
              placeholder="Test any ZIP (e.g. 32162)"
              value={testZip}
              onChange={(e) => setTestZip(e.target.value.replace(/\D/g, '').slice(0, 5))}
              style={{ width: '12.5rem' }}
            />
            <button
              type="submit"
              className="adm-btn adm-btn-primary adm-btn-sm"
              disabled={testBusy || testZip.length !== 5}
            >
              {testBusy ? 'Checking...' : 'Test Coverage'}
            </button>
          </form>
        </div>

        <div className="adm-card-body space-y-3">
          {testResult && (
            <div
              role="status"
              style={{
                padding: '0.65rem 0.9rem',
                borderRadius: '8px',
                fontSize: '0.84rem',
                fontWeight: 600,
                background:
                  testResult.tone === 'ok'
                    ? '#ECFDF5'
                    : testResult.tone === 'warn'
                      ? '#FFFBEB'
                      : '#FEF2F2',
                border:
                  testResult.tone === 'ok'
                    ? '1px solid #A7F3D0'
                    : testResult.tone === 'warn'
                      ? '1px solid #FDE68A'
                      : '1px solid #FECACA',
                color:
                  testResult.tone === 'ok'
                    ? '#065F46'
                    : testResult.tone === 'warn'
                      ? '#92400E'
                      : '#B91C1C'
              }}
            >
              {testResult.text}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <input
              type="search"
              className="adm-input"
              placeholder="Filter configured ZIPs by code, city, state, or provider..."
              value={zipFilter}
              onChange={(e) => setZipFilter(e.target.value)}
              style={{ maxWidth: '24rem' }}
            />
            <span style={{ fontSize: '0.78rem', color: 'var(--adm-muted-fg)' }}>
              Showing {filteredCoveredZips.length} of {groupedCoveredZips.length} unique ZIP codes
            </span>
          </div>

          {filteredCoveredZips.length === 0 ? (
            <div style={{ padding: '1.25rem', textAlign: 'center', color: 'var(--adm-muted-fg)', fontSize: '0.86rem' }}>
              No configured ZIP codes match your filter. Add a Dermatologist ZIP, Practice Office ZIP, or Service ZIPs under Practices to expand coverage.
            </div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>ZIP Code</th>
                    <th>City / State</th>
                    <th>Coverage Type</th>
                    <th>Covered By (Practices / Providers)</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCoveredZips.map((z) => (
                    <tr key={z.zip}>
                      <td>
                        <button
                          type="button"
                          onClick={() => focusZipOnMap(z.lat, z.lng)}
                          disabled={z.lat == null || z.lng == null}
                          title="Zoom to ZIP on map"
                          style={{
                            fontFamily: 'monospace',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            color: '#006890',
                            background: '#F0F9FF',
                            border: '1px solid #BAE6FD',
                            borderRadius: '6px',
                            padding: '0.2rem 0.55rem',
                            cursor: z.lat != null && z.lng != null ? 'pointer' : 'default'
                          }}
                        >
                          {z.zip}
                        </button>
                      </td>
                      <td>{[z.city, z.state].filter(Boolean).join(', ') || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                          {z.sources.map((src) => (
                            <span
                              key={src}
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                padding: '0.16rem 0.5rem',
                                borderRadius: '999px',
                                background:
                                  src === 'service_zip'
                                    ? '#F0FDFA'
                                    : src === 'office'
                                      ? '#EFF6FF'
                                      : '#F8FAFC',
                                color:
                                  src === 'service_zip'
                                    ? '#0F766E'
                                    : src === 'office'
                                      ? '#1D4ED8'
                                      : '#334155',
                                border: '1px solid #E2E8F0'
                              }}
                            >
                              {src === 'dermatologist'
                                ? 'Clinician ZIP'
                                : src === 'office'
                                  ? 'Office Location'
                                  : 'Service ZIP'}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td style={{ fontWeight: 500, fontSize: '0.84rem' }}>
                        {z.entities.join(' · ') || '—'}
                      </td>
                      <td>
                        <span
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '0.18rem 0.55rem',
                            borderRadius: '999px',
                            background: z.active ? '#ECFDF5' : '#F1F5F9',
                            color: z.active ? '#047857' : '#64748B',
                            border: z.active ? '1px solid #A7F3D0' : '1px solid #CBD5E1'
                          }}
                        >
                          {z.active ? 'Active on /submit' : 'Inactive / Pending'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
