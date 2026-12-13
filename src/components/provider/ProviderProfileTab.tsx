import React, { useCallback, useEffect, useState } from 'react';

export interface WeeklyDayHours {
  enabled: boolean;
  start: string;
  end: string;
}

export type WeeklyScheduleMap = Record<
  'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun',
  WeeklyDayHours
>;

export interface ClinicalTemplate {
  id: string;
  category: 'suspicious' | 'not_suspicious';
  title: string;
  nextStep: string;
}

export interface TemplateAcceptance {
  version: number;
  acceptedAt: string;
  acceptedBy: string;
}

export interface PracticeMaterialLink {
  title: string;
  url: string;
  kind: 'educational' | 'promotional';
}

export interface ProviderLocationItem {
  id: string;
  organizationId: string;
  name: string;
  address: string;
  zipCode: string;
  phone: string;
  active: boolean;
  customerServiceEmail: string;
  bookingLinkInPerson: string;
  bookingLinkTelehealth: string;
  serviceZips: string[];
  appointmentClinicianPolicy: string;
  designatedAppointmentClinicians: string;
  assignedDermIds: string[];
}

export interface ProviderTeamLite {
  id: string;
  name: string;
  email: string;
  clinicalRole: string;
  credentials: string;
}

interface ProviderProfileData {
  id: string;
  name: string;
  email: string;
  licenseNumber: string;
  phone: string;
  clinicalRole: string;
  credentials: string;
  npiNumber: string;
  avatarUrl: string;
  officeAddress: string;
  zipCode: string;
  businessHoursSchedule: WeeklyScheduleMap;
  insuranceAccepted: string[];
  emailAlertsEnabled: boolean;
  impressionTemplates: ClinicalTemplate[];
  templateVersion: number;
  templateAcceptanceLog: TemplateAcceptance[];
  customerServiceEmail: string;
  bookingLinkInPerson: string;
  bookingLinkTelehealth: string;
  serviceZips: string[];
  materialsLinks: PracticeMaterialLink[];
  organizationId: string;
  organizationName: string;
}

interface ProviderProfileTabProps {
  accessToken: string | null;
  onProfileUpdated?: () => void;
}

const DAY_LABELS: Array<{ key: keyof WeeklyScheduleMap; label: string }> = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' }
];

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-US', {
    month: 'numeric',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function formatShort(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US');
}

export const ProviderProfileTab: React.FC<ProviderProfileTabProps> = ({
  accessToken,
  onProfileUpdated
}) => {
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState<string>('');
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [profile, setProfile] = useState<ProviderProfileData | null>(null);
  const [locations, setLocations] = useState<ProviderLocationItem[]>([]);
  const [teamMembers, setTeamMembers] = useState<ProviderTeamLite[]>([]);

  // Template customizer state
  const [editingTemplates, setEditingTemplates] = useState(false);
  const [draftTemplates, setDraftTemplates] = useState<ClinicalTemplate[]>([]);
  const [confirmTemplateAccept, setConfirmTemplateAccept] = useState(false);

  // Practice settings text helpers
  const [serviceZipsText, setServiceZipsText] = useState('');
  const [showAddMaterial, setShowAddMaterial] = useState(false);
  const [matTitle, setMatTitle] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [matKind, setMatKind] = useState<'educational' | 'promotional'>('educational');

  // Insurance input
  const [newInsurance, setNewInsurance] = useState('');

  // Location editor state
  const [showNewLocation, setShowNewLocation] = useState(false);
  const [newLocName, setNewLocName] = useState('');
  const [newLocAddress, setNewLocAddress] = useState('');
  const [newLocZip, setNewLocZip] = useState('');
  const [newLocPhone, setNewLocPhone] = useState('');
  const [locBusyId, setLocBusyId] = useState('');

  const loadProfile = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/provider/profile', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setBanner({ tone: 'err', text: data.error || 'Could not load clinician profile.' });
      } else {
        setProfile(data.profile as ProviderProfileData);
        setServiceZipsText(((data.profile?.serviceZips as string[]) || []).join(', '));
        setDraftTemplates((data.profile?.impressionTemplates as ClinicalTemplate[]) || []);
        setLocations((data.locations as ProviderLocationItem[]) || []);
        setTeamMembers((data.teamMembers as ProviderTeamLite[]) || []);
      }
    } catch {
      setBanner({ tone: 'err', text: 'Network error loading clinician profile.' });
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const saveProfileSection = async (
    section: 'clinician' | 'templates' | 'practice_settings' | 'hours_insurance_alerts' | 'all',
    extraBody?: Record<string, unknown>
  ) => {
    if (!accessToken || !profile) return;
    setSavingSection(section);
    setBanner(null);
    try {
      const resp = await fetch('/api/provider/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          section,
          name: profile.name,
          licenseNumber: profile.licenseNumber,
          phone: profile.phone,
          clinicalRole: profile.clinicalRole,
          credentials: profile.credentials,
          npiNumber: profile.npiNumber,
          avatarUrl: profile.avatarUrl,
          officeAddress: profile.officeAddress,
          zipCode: profile.zipCode,
          customerServiceEmail: profile.customerServiceEmail,
          bookingLinkInPerson: profile.bookingLinkInPerson,
          bookingLinkTelehealth: profile.bookingLinkTelehealth,
          serviceZips: serviceZipsText,
          materialsLinks: profile.materialsLinks,
          businessHoursSchedule: profile.businessHoursSchedule,
          insuranceAccepted: profile.insuranceAccepted,
          emailAlertsEnabled: profile.emailAlertsEnabled,
          ...extraBody
        })
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setBanner({ tone: 'err', text: data.error || 'Failed to save changes.' });
      } else {
        setProfile(data.profile as ProviderProfileData);
        setServiceZipsText(((data.profile?.serviceZips as string[]) || []).join(', '));
        setDraftTemplates((data.profile?.impressionTemplates as ClinicalTemplate[]) || []);
        setLocations((data.locations as ProviderLocationItem[]) || []);
        setBanner({
          tone: 'ok',
          text:
            section === 'templates'
              ? `Version ${data.profile.templateVersion} clinical impression templates accepted and logged.`
              : 'Clinician profile & practice settings saved.'
        });
        onProfileUpdated?.();
      }
    } catch {
      setBanner({ tone: 'err', text: 'Network error while saving profile.' });
    } finally {
      setSavingSection('');
    }
  };

  const handleSaveLocation = async (loc: ProviderLocationItem) => {
    if (!accessToken) return;
    setLocBusyId(loc.id);
    setBanner(null);
    try {
      const resp = await fetch('/api/provider/company', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          action: 'save_location',
          locationId: loc.id,
          name: loc.name,
          address: loc.address,
          zipCode: loc.zipCode,
          phone: loc.phone,
          active: loc.active,
          customerServiceEmail: loc.customerServiceEmail,
          bookingLinkInPerson: loc.bookingLinkInPerson,
          bookingLinkTelehealth: loc.bookingLinkTelehealth,
          serviceZips: loc.serviceZips,
          appointmentClinicianPolicy: loc.appointmentClinicianPolicy,
          designatedAppointmentClinicians: loc.designatedAppointmentClinicians,
          assignedDermIds: loc.assignedDermIds
        })
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setBanner({ tone: 'err', text: data.error || 'Could not save location.' });
      } else {
        setLocations((data.locations as ProviderLocationItem[]) || []);
        setBanner({ tone: 'ok', text: `Saved office settings for "${loc.name}".` });
        onProfileUpdated?.();
      }
    } catch {
      setBanner({ tone: 'err', text: 'Network error saving office location.' });
    } finally {
      setLocBusyId('');
    }
  };

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newLocName.trim()) return;
    setLocBusyId('new');
    try {
      const resp = await fetch('/api/provider/company', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          action: 'save_location',
          name: newLocName.trim(),
          address: newLocAddress.trim(),
          zipCode: newLocZip.trim() || '32159',
          phone: newLocPhone.trim(),
          active: true,
          assignedDermIds: profile ? [profile.id] : []
        })
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        setLocations((data.locations as ProviderLocationItem[]) || []);
        setNewLocName('');
        setNewLocAddress('');
        setNewLocZip('');
        setNewLocPhone('');
        setShowNewLocation(false);
        setBanner({ tone: 'ok', text: 'New practice location added.' });
      }
    } finally {
      setLocBusyId('');
    }
  };

  const handleDeleteLocation = async (locationId: string) => {
    if (!accessToken) return;
    setLocBusyId(locationId);
    try {
      const resp = await fetch('/api/provider/company', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ action: 'delete_location', locationId })
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        setLocations((data.locations as ProviderLocationItem[]) || []);
        setBanner({ tone: 'ok', text: 'Location deleted.' });
      }
    } finally {
      setLocBusyId('');
    }
  };

  if (loading || !profile) {
    return (
      <div className="adm-card" style={{ padding: '2.25rem 1.5rem' }} role="status" aria-live="polite">
        <div className="adm-loading-state">
          <span className="adm-spinner adm-spinner-lg" aria-hidden="true" />
          <div style={{ color: '#003858', fontWeight: 700, fontSize: '0.92rem' }}>
            Loading clinician profile, templates, and practice settings...
          </div>
        </div>
      </div>
    );
  }

  const latestAcceptance = profile.templateAcceptanceLog[0];

  return (
    <div className="adm-settings-grid">
      {banner && (
        <div
          role="status"
          className="adm-settings-span-full"
          style={{
            padding: '0.8rem 1rem',
            borderRadius: '10px',
            fontSize: '0.86rem',
            fontWeight: 600,
            background: banner.tone === 'ok' ? '#ECFDF5' : '#FEF2F2',
            border: banner.tone === 'ok' ? '1px solid #A7F3D0' : '1px solid #FECACA',
            color: banner.tone === 'ok' ? '#065F46' : '#B91C1C'
          }}
        >
          {banner.text}
        </div>
      )}

      {/* 1. Contact Information & 2. Clinical Role & Credentials */}
      <div className="adm-card" style={{ padding: '1.4rem 1.5rem' }}>
        <h2 style={{ fontSize: '1.08rem', color: '#003858', margin: '0 0 0.2rem' }}>
          Contact Information &amp; Clinical Credentials
        </h2>
        <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '0 0 1.1rem' }}>
          Your name, email, license details, NPI number, and clinical credentials shown to patients on assessments.
        </p>

        <div className="form-grid-2" style={{ gap: '0.9rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="pp-name">Full Name</label>
            <input id="pp-name" className="form-input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="pp-email">Email (tied to account)</label>
            <input id="pp-email" className="form-input" value={profile.email} disabled style={{ background: '#F8FAFC', color: '#64748B' }} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="pp-license">License Number</label>
            <input id="pp-license" className="form-input" value={profile.licenseNumber} onChange={(e) => setProfile({ ...profile, licenseNumber: e.target.value })} placeholder="e.g. FL-ME12345" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="pp-phone">Phone Number</label>
            <input id="pp-phone" className="form-input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="(555) 123-4567" />
          </div>
        </div>

        <div style={{ borderTop: '1px solid #E2E8F0', margin: '0.6rem 0 1rem', paddingTop: '1rem' }}>
          <div className="form-grid-2" style={{ gap: '0.9rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="pp-role">Clinical Role</label>
              <select
                id="pp-role"
                className="form-input"
                value={profile.clinicalRole}
                onChange={(e) => setProfile({ ...profile, clinicalRole: e.target.value })}
              >
                <option value="physician">Dermatologist / Physician (MD / DO)</option>
                <option value="physician_assistant">Physician Assistant (PA-C)</option>
                <option value="nurse_practitioner">Nurse Practitioner (NP)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pp-creds">Credentials</label>
              <input id="pp-creds" className="form-input" value={profile.credentials} onChange={(e) => setProfile({ ...profile, credentials: e.target.value })} placeholder="e.g. MD, FAAD" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pp-npi">NPI Number</label>
              <input id="pp-npi" className="form-input" value={profile.npiNumber} onChange={(e) => setProfile({ ...profile, npiNumber: e.target.value })} placeholder="10-digit NPI" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pp-avatar">Profile Image Link</label>
              <input id="pp-avatar" className="form-input" value={profile.avatarUrl} onChange={(e) => setProfile({ ...profile, avatarUrl: e.target.value })} placeholder="https://..." />
            </div>
          </div>

          <div className="form-grid-2" style={{ gap: '0.9rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="pp-addr">Primary Office Address</label>
              <input id="pp-addr" className="form-input" value={profile.officeAddress} onChange={(e) => setProfile({ ...profile, officeAddress: e.target.value })} placeholder="123 Clinical Way, Suite 200" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pp-zip">Primary ZIP Code</label>
              <input id="pp-zip" className="form-input" value={profile.zipCode} onChange={(e) => setProfile({ ...profile, zipCode: e.target.value })} placeholder="32159" />
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={savingSection === 'clinician'}
          onClick={() => void saveProfileSection('clinician')}
        >
          {savingSection === 'clinician' ? 'Saving...' : 'Save Clinician Details'}
        </button>
      </div>

      {/* 3. Versioned Clinical Impression Templates + Acceptance Log */}
      <div className="adm-card" style={{ padding: '1.4rem 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.08rem', color: '#003858', margin: '0 0 0.2rem' }}>
              Clinical Impression Templates
            </h2>
            <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
              Customize the standardized response options used during triage. Changes require confirmation and apply to future reviews only; past assessments preserve their original wording.
            </p>
          </div>
          {!editingTemplates && (
            <button
              type="button"
              className="adm-btn adm-btn-outline"
              onClick={() => {
                setDraftTemplates(profile.impressionTemplates.map((t) => ({ ...t })));
                setConfirmTemplateAccept(false);
                setEditingTemplates(true);
              }}
            >
              ✎ Customize
            </button>
          )}
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 700, color: '#047857', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '999px', padding: '0.22rem 0.7rem', margin: '0.5rem 0 0.9rem' }}>
          ✓ Version {profile.templateVersion} accepted on {formatShort(latestAcceptance?.acceptedAt)}
        </div>

        {!editingTemplates ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {profile.impressionTemplates.map((tpl) => (
              <div
                key={tpl.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                  padding: '0.85rem 1rem',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  background: '#FAFCFE'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#003858' }}>{tpl.title}</div>
                  <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.15rem' }}>
                    Next step: {tpl.nextStep}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.65rem',
                    borderRadius: '999px',
                    background: tpl.category === 'suspicious' ? '#FEF2F2' : '#F0FDFA',
                    color: tpl.category === 'suspicious' ? '#B91C1C' : '#0F766E',
                    border: tpl.category === 'suspicious' ? '1px solid #FECACA' : '1px solid #99F6E4'
                  }}
                >
                  {tpl.category === 'suspicious' ? 'Suspicious' : 'Not Suspicious'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '12px', padding: '1rem' }}>
            {draftTemplates.map((tpl, idx) => (
              <div key={tpl.id} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <select
                    className="form-input"
                    style={{ width: 'auto', padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
                    value={tpl.category}
                    onChange={(e) => {
                      const next = [...draftTemplates];
                      next[idx] = { ...tpl, category: e.target.value === 'not_suspicious' ? 'not_suspicious' : 'suspicious' };
                      setDraftTemplates(next);
                    }}
                  >
                    <option value="suspicious">Suspicious</option>
                    <option value="not_suspicious">Not Suspicious (3–6 mo follow-up)</option>
                  </select>
                  {draftTemplates.length > 2 && (
                    <button
                      type="button"
                      className="adm-btn adm-btn-ghost"
                      style={{ color: '#DC2626', fontSize: '0.78rem' }}
                      onClick={() => setDraftTemplates(draftTemplates.filter((_, i) => i !== idx))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="form-group" style={{ marginBottom: '0.5rem' }}>
                  <label className="form-label">Clinical Impression Wording</label>
                  <input
                    className="form-input"
                    value={tpl.title}
                    onChange={(e) => {
                      const next = [...draftTemplates];
                      next[idx] = { ...tpl, title: e.target.value };
                      setDraftTemplates(next);
                    }}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Recommended Next Step</label>
                  <input
                    className="form-input"
                    value={tpl.nextStep}
                    onChange={(e) => {
                      const next = [...draftTemplates];
                      next[idx] = { ...tpl, nextStep: e.target.value };
                      setDraftTemplates(next);
                    }}
                  />
                </div>
              </div>
            ))}

            <button
              type="button"
              className="adm-btn adm-btn-outline"
              style={{ alignSelf: 'flex-start' }}
              onClick={() =>
                setDraftTemplates([
                  ...draftTemplates,
                  {
                    id: `tpl_custom_${Date.now()}`,
                    category: 'suspicious',
                    title: 'Suspicious — Recommend dermatology evaluation',
                    nextStep: 'Schedule an in-person skin examination'
                  }
                ])
              }
            >
              + Add Option
            </button>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.82rem', color: '#0F172A', cursor: 'pointer', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '8px', padding: '0.7rem 0.85rem' }}>
              <input
                type="checkbox"
                checked={confirmTemplateAccept}
                onChange={(e) => setConfirmTemplateAccept(e.target.checked)}
                style={{ marginTop: '0.2rem' }}
              />
              <span>
                I confirm and accept Version {profile.templateVersion + 1} of these clinical impression templates for all future triage assessments.
              </span>
            </label>

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-primary"
                disabled={!confirmTemplateAccept || savingSection === 'templates'}
                onClick={async () => {
                  await saveProfileSection('templates', {
                    impressionTemplates: draftTemplates,
                    incrementTemplateVersion: true
                  });
                  setEditingTemplates(false);
                }}
              >
                {savingSection === 'templates' ? 'Saving...' : `Accept & Save Version ${profile.templateVersion + 1}`}
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-outline"
                onClick={() => setEditingTemplates(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div style={{ marginTop: '0.9rem', paddingTop: '0.75rem', borderTop: '1px solid #E2E8F0', fontSize: '0.78rem', color: '#64748B' }}>
          <strong style={{ color: '#334155', display: 'block', marginBottom: '0.25rem' }}>Recent Acceptance Log</strong>
          {profile.templateAcceptanceLog.slice(0, 5).map((entry, idx) => (
            <div key={`${entry.version}-${idx}`}>
              Version {entry.version} — accepted {formatDate(entry.acceptedAt)} ({entry.acceptedBy})
            </div>
          ))}
        </div>
      </div>

      {/* 4. Practice Booking & Service Settings + Educational Materials */}
      <div className="adm-card" style={{ padding: '1.4rem 1.5rem' }}>
        <h2 style={{ fontSize: '1.08rem', color: '#003858', margin: '0 0 0.2rem' }}>
          Practice Booking &amp; Service Settings
        </h2>
        <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '0 0 1rem' }}>
          Booking links and educational resources displayed to consumers inside their encrypted Patient Dashboard.
        </p>

        <div className="form-grid-2" style={{ gap: '0.9rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="pp-cs-email">Customer-Service Email</label>
            <input id="pp-cs-email" type="email" className="form-input" value={profile.customerServiceEmail} onChange={(e) => setProfile({ ...profile, customerServiceEmail: e.target.value })} placeholder="intake@practice.org" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="pp-book-ip">In-Person Booking Link</label>
            <input id="pp-book-ip" className="form-input" value={profile.bookingLinkInPerson} onChange={(e) => setProfile({ ...profile, bookingLinkInPerson: e.target.value })} placeholder="https://practice.org/book" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="pp-book-th">Telehealth Booking Link</label>
            <input id="pp-book-th" className="form-input" value={profile.bookingLinkTelehealth} onChange={(e) => setProfile({ ...profile, bookingLinkTelehealth: e.target.value })} placeholder="https://practice.org/telehealth" />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="pp-zips">Service ZIP Codes (comma-separated)</label>
            <input id="pp-zips" className="form-input" value={serviceZipsText} onChange={(e) => setServiceZipsText(e.target.value)} placeholder="32159, 32162, 32163" />
          </div>
        </div>

        <div style={{ marginTop: '0.6rem', paddingTop: '0.9rem', borderTop: '1px solid #E2E8F0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <strong style={{ fontSize: '0.88rem', color: '#003858' }}>Educational &amp; Promotional Materials</strong>
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setShowAddMaterial((v) => !v)}>
              + Add Material
            </button>
          </div>
          <p style={{ fontSize: '0.76rem', color: '#DC2626', fontWeight: 600, margin: '0 0 0.75rem' }}>
            Add only public practice resources — never upload or link end-user health information (PHI).
          </p>

          {showAddMaterial && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto auto', gap: '0.5rem', marginBottom: '0.75rem', alignItems: 'end' }}>
              <input className="form-input" placeholder="Resource title (e.g. Sun Safety PDF)" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} />
              <input className="form-input" placeholder="https://..." value={matUrl} onChange={(e) => setMatUrl(e.target.value)} />
              <select className="form-input" value={matKind} onChange={(e) => setMatKind(e.target.value === 'promotional' ? 'promotional' : 'educational')}>
                <option value="educational">Educational</option>
                <option value="promotional">Promotional</option>
              </select>
              <button
                type="button"
                className="adm-btn adm-btn-primary"
                onClick={() => {
                  if (!matTitle.trim() || !matUrl.trim()) return;
                  setProfile({
                    ...profile,
                    materialsLinks: [
                      ...profile.materialsLinks,
                      { title: matTitle.trim(), url: matUrl.trim(), kind: matKind }
                    ]
                  });
                  setMatTitle('');
                  setMatUrl('');
                  setShowAddMaterial(false);
                }}
              >
                Add
              </button>
            </div>
          )}

          {profile.materialsLinks.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: '#64748B', marginBottom: '0.85rem' }}>
              No practice educational materials added yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '0.9rem' }}>
              {profile.materialsLinks.map((m, i) => (
                <div key={`${m.url}-${i}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.55rem 0.75rem', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: '0.82rem' }}>
                  <div>
                    <strong>{m.title}</strong>{' '}
                    <span style={{ color: '#64748B' }}>({m.kind})</span> —{' '}
                    <a href={m.url} target="_blank" rel="noreferrer" style={{ color: '#0284C7' }}>{m.url}</a>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        materialsLinks: profile.materialsLinks.filter((_, idx) => idx !== i)
                      })
                    }
                    style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', fontWeight: 700 }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={savingSection === 'practice_settings'}
          onClick={() => void saveProfileSection('practice_settings')}
        >
          {savingSection === 'practice_settings' ? 'Saving...' : 'Save Practice Settings'}
        </button>
      </div>

      {/* 5. Practice Locations & Reviewer Routing */}
      <div className="adm-card" style={{ padding: '1.4rem 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1.08rem', color: '#003858', margin: '0 0 0.2rem' }}>
              Practice Locations
            </h2>
            <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
              New cases route to the closest active location. Toggle whether follow-up visits must be scheduled with the reviewing clinician.
            </p>
          </div>
          <button type="button" className="adm-btn adm-btn-outline" onClick={() => setShowNewLocation((v) => !v)}>
            + Add Location
          </button>
        </div>

        {showNewLocation && (
          <form onSubmit={handleCreateLocation} style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '1rem', marginBottom: '1rem' }}>
            <div className="form-grid-2" style={{ gap: '0.75rem' }}>
              <input className="form-input" required placeholder="Office Name (e.g. North Clinic)" value={newLocName} onChange={(e) => setNewLocName(e.target.value)} />
              <input className="form-input" placeholder="ZIP Code (e.g. 32159)" value={newLocZip} onChange={(e) => setNewLocZip(e.target.value)} />
              <input className="form-input" placeholder="Street Address" value={newLocAddress} onChange={(e) => setNewLocAddress(e.target.value)} />
              <input className="form-input" placeholder="Office Phone" value={newLocPhone} onChange={(e) => setNewLocPhone(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
              <button type="submit" disabled={locBusyId === 'new'} className="btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.84rem' }}>
                {locBusyId === 'new' ? 'Adding...' : 'Create Location'}
              </button>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setShowNewLocation(false)}>Cancel</button>
            </div>
          </form>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {locations.map((loc, idx) => (
            <div key={loc.id} style={{ border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem 1.1rem', background: '#FAFCFE' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.75rem' }}>
                <div>
                  <strong style={{ color: '#003858', fontSize: '0.96rem' }}>{loc.name}</strong>
                  <div style={{ fontSize: '0.78rem', color: '#64748B' }}>{loc.address || 'Address not set'} · ZIP {loc.zipCode || '—'}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 700, color: loc.active ? '#0F766E' : '#64748B', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={loc.active}
                      onChange={(e) => {
                        const next = [...locations];
                        next[idx] = { ...loc, active: e.target.checked };
                        setLocations(next);
                      }}
                    />
                    Active
                  </label>
                  {locations.length > 1 && (
                    <button
                      type="button"
                      disabled={locBusyId === loc.id}
                      onClick={() => void handleDeleteLocation(loc.id)}
                      style={{ background: 'none', border: 'none', color: '#DC2626', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div style={{ background: '#F1F5F9', borderRadius: '8px', padding: '0.75rem 0.9rem', marginBottom: '0.75rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.83rem', fontWeight: 700, color: '#003858', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={loc.appointmentClinicianPolicy === 'same_reviewer_only'}
                    onChange={(e) => {
                      const next = [...locations];
                      next[idx] = {
                        ...loc,
                        appointmentClinicianPolicy: e.target.checked ? 'same_reviewer_only' : 'different_allowed'
                      };
                      setLocations(next);
                    }}
                  />
                  Visit must be with the reviewer
                </label>
                <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.2rem', marginBottom: '0.55rem' }}>
                  Off (default): the consumer can book with any licensed healthcare professional at this office.
                </div>
                <input
                  className="form-input"
                  placeholder="Book appointments with (optional, e.g. Dr. Lee, Dr. Patel)"
                  value={loc.designatedAppointmentClinicians}
                  onChange={(e) => {
                    const next = [...locations];
                    next[idx] = { ...loc, designatedAppointmentClinicians: e.target.value };
                    setLocations(next);
                  }}
                />
              </div>

              <div className="form-grid-2" style={{ gap: '0.65rem', marginBottom: '0.75rem' }}>
                <input
                  className="form-input"
                  placeholder="Office customer-service email"
                  value={loc.customerServiceEmail}
                  onChange={(e) => {
                    const next = [...locations];
                    next[idx] = { ...loc, customerServiceEmail: e.target.value };
                    setLocations(next);
                  }}
                />
                <input
                  className="form-input"
                  placeholder="Office in-person booking link"
                  value={loc.bookingLinkInPerson}
                  onChange={(e) => {
                    const next = [...locations];
                    next[idx] = { ...loc, bookingLinkInPerson: e.target.value };
                    setLocations(next);
                  }}
                />
              </div>

              {teamMembers.length > 0 && (
                <div style={{ marginBottom: '0.75rem' }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>
                    Licensed healthcare professionals at this location:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
                    {teamMembers.map((tm) => {
                      const checked = loc.assignedDermIds.includes(tm.id);
                      return (
                        <label key={tm.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const nextIds = e.target.checked
                                ? [...loc.assignedDermIds, tm.id]
                                : loc.assignedDermIds.filter((id) => id !== tm.id);
                              const next = [...locations];
                              next[idx] = { ...loc, assignedDermIds: nextIds };
                              setLocations(next);
                            }}
                          />
                          {tm.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                className="adm-btn adm-btn-primary"
                disabled={locBusyId === loc.id}
                onClick={() => void handleSaveLocation(loc)}
              >
                {locBusyId === loc.id ? 'Saving...' : 'Save Office Settings'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 6. Business Hours (SLA Calculator) */}
      <div className="adm-card" style={{ padding: '1.4rem 1.5rem' }}>
        <h2 style={{ fontSize: '1.08rem', color: '#003858', margin: '0 0 0.2rem' }}>
          Business Hours (Drives SLA Overdue Deadlines)
        </h2>
        <p style={{ fontSize: '0.82rem', color: '#64748B', margin: '0 0 1rem' }}>
          Toggle each day on or off and set custom operating hours. Review deadlines and Overdue badges calculate automatically from your active days.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {DAY_LABELS.map(({ key, label }) => {
            const cfg = profile.businessHoursSchedule[key];
            return (
              <div
                key={key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '8px',
                  background: cfg.enabled ? '#FFFFFF' : '#F8FAFC',
                  border: '1px solid #E2E8F0'
                }}
              >
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', minWidth: '130px', fontWeight: 700, fontSize: '0.86rem', color: '#0F172A', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={cfg.enabled}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        businessHoursSchedule: {
                          ...profile.businessHoursSchedule,
                          [key]: { ...cfg, enabled: e.target.checked }
                        }
                      })
                    }
                  />
                  {label}
                </label>

                {cfg.enabled ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <input
                      type="time"
                      className="form-input"
                      style={{ width: 'auto', padding: '0.32rem 0.55rem', fontSize: '0.82rem' }}
                      value={cfg.start}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          businessHoursSchedule: {
                            ...profile.businessHoursSchedule,
                            [key]: { ...cfg, start: e.target.value }
                          }
                        })
                      }
                    />
                    <span style={{ fontSize: '0.8rem', color: '#64748B' }}>to</span>
                    <input
                      type="time"
                      className="form-input"
                      style={{ width: 'auto', padding: '0.32rem 0.55rem', fontSize: '0.82rem' }}
                      value={cfg.end}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          businessHoursSchedule: {
                            ...profile.businessHoursSchedule,
                            [key]: { ...cfg, end: e.target.value }
                          }
                        })
                      }
                    />
                    <button
                      type="button"
                      className="adm-btn adm-btn-ghost"
                      style={{ fontSize: '0.76rem' }}
                      title="Copy these hours to all enabled days"
                      onClick={() => {
                        const updated = { ...profile.businessHoursSchedule };
                        for (const d of DAY_LABELS) {
                          if (updated[d.key].enabled) {
                            updated[d.key] = { ...updated[d.key], start: cfg.start, end: cfg.end };
                          }
                        }
                        setProfile({ ...profile, businessHoursSchedule: updated });
                      }}
                    >
                      Copy to all
                    </button>
                  </div>
                ) : (
                  <span style={{ fontSize: '0.8rem', color: '#94A3B8', fontWeight: 600 }}>Closed</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 7. Insurance Accepted & 8. Email Notifications */}
      <div className="adm-card" style={{ padding: '1.4rem 1.5rem' }}>
        <h2 style={{ fontSize: '1.08rem', color: '#003858', margin: '0 0 0.2rem' }}>
          Insurance Accepted &amp; Email Notifications
        </h2>

        <div style={{ marginTop: '0.75rem', marginBottom: '1.15rem' }}>
          <label className="form-label" htmlFor="pp-ins">Insurances Accepted by Your Practice</label>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <input
              id="pp-ins"
              className="form-input"
              placeholder="e.g. Aetna, Blue Cross Blue Shield, Medicare"
              value={newInsurance}
              onChange={(e) => setNewInsurance(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const val = newInsurance.trim();
                  if (val && !profile.insuranceAccepted.includes(val)) {
                    setProfile({ ...profile, insuranceAccepted: [...profile.insuranceAccepted, val] });
                    setNewInsurance('');
                  }
                }
              }}
            />
            <button
              type="button"
              className="adm-btn adm-btn-outline"
              onClick={() => {
                const val = newInsurance.trim();
                if (val && !profile.insuranceAccepted.includes(val)) {
                  setProfile({ ...profile, insuranceAccepted: [...profile.insuranceAccepted, val] });
                  setNewInsurance('');
                }
              }}
            >
              Add
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {profile.insuranceAccepted.length === 0 ? (
              <span style={{ fontSize: '0.8rem', color: '#94A3B8' }}>No insurance plans listed yet.</span>
            ) : (
              profile.insuranceAccepted.map((ins) => (
                <span
                  key={ins}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    padding: '0.25rem 0.65rem',
                    borderRadius: '999px',
                    background: '#F0F9FF',
                    border: '1px solid #BAE6FD',
                    color: '#0369A1'
                  }}
                >
                  {ins}
                  <button
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        insuranceAccepted: profile.insuranceAccepted.filter((x) => x !== ins)
                      })
                    }
                    style={{ background: 'none', border: 'none', color: '#0369A1', cursor: 'pointer', fontWeight: 800, padding: 0 }}
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '1rem', marginBottom: '1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#003858' }}>New Submission Alerts</div>
            <div style={{ fontSize: '0.8rem', color: '#64748B' }}>
              Get an email when a new submission is assigned to you. No patient details or PHI are ever included.
            </div>
          </div>
          <input
            type="checkbox"
            checked={profile.emailAlertsEnabled}
            onChange={(e) => setProfile({ ...profile, emailAlertsEnabled: e.target.checked })}
            style={{ width: '20px', height: '20px', cursor: 'pointer' }}
          />
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={savingSection === 'hours_insurance_alerts'}
          onClick={() => void saveProfileSection('hours_insurance_alerts')}
        >
          {savingSection === 'hours_insurance_alerts' ? 'Saving...' : 'Save Hours, Insurance & Alerts'}
        </button>
      </div>
    </div>
  );
};
