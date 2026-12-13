import React, { useEffect, useState } from 'react';
import {
  AdminDermatologist,
  AdminMaterialLink,
  AdminOrganization,
  AdminSubmission,
  CLINICAL_ROLES,
  genTempPassword
} from './adminData';
import { AdminIcons, AdmSwitch, OrgOrOfficeSettingsSection } from './AdminShared';

interface DetailRowProps {
  label: string;
  children: React.ReactNode;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, children }) => (
  <div className="adm-detail-row">
    <span className="adm-detail-label">{label}</span>
    <span className="adm-detail-val">{children}</span>
  </div>
);

interface ProviderDetailModalProps {
  derm: AdminDermatologist;
  org: AdminOrganization | null;
  submissions: AdminSubmission[];
  onClose: () => void;
  onSaveClinician: (
    dermId: string,
    patch: {
      clinical_role: AdminDermatologist['clinical_role'];
      credentials: string | null;
      npi_number: string | null;
      avatar_url: string;
    }
  ) => void;
  onSaveOrgSettings: (
    orgId: string,
    patch: {
      customer_service_email: string;
      booking_link_in_person: string;
      booking_link_telehealth: string;
      service_zips: string[];
      materials_links?: AdminMaterialLink[];
    }
  ) => void;
  showToast: (title: string, description?: string, variant?: 'default' | 'destructive') => void;
}

export const ProviderDetailModal: React.FC<ProviderDetailModalProps> = ({
  derm,
  org,
  submissions,
  onClose,
  onSaveClinician,
  onSaveOrgSettings,
  showToast
}) => {
  const [role, setRole] = useState<AdminDermatologist['clinical_role']>(derm.clinical_role);
  const [credentials, setCredentials] = useState(derm.credentials || '');
  const [npiNumber, setNpiNumber] = useState(derm.npi_number || '');
  const [avatarUrl, setAvatarUrl] = useState(derm.avatar_url || '');

  useEffect(() => {
    setRole(derm.clinical_role);
    setCredentials(derm.credentials || '');
    setNpiNumber(derm.npi_number || '');
    setAvatarUrl(derm.avatar_url || '');
  }, [derm]);

  const cases = submissions.filter((s) => s.assigned_derm_id === derm.id);
  const stats = {
    total: cases.length,
    pending: cases.filter((c) => c.status === 'pending').length,
    reviewed: cases.filter((c) => c.status === 'reviewed').length,
    doOver: cases.filter((c) => c.status === 'do_over').length
  };
  const agreements = derm.agreements || [];

  const handleSaveClinician = () => {
    const cleanNpi = npiNumber.replace(/\D/g, '');
    const av = avatarUrl.trim();
    if (cleanNpi && !/^\d{10}$/.test(cleanNpi)) {
      showToast('NPI must be 10 digits', '', 'destructive');
      return;
    }
    if (av && !/^https:\/\/\S+$/.test(av)) {
      showToast('Profile image link must start with https://', '', 'destructive');
      return;
    }
    onSaveClinician(derm.id, {
      clinical_role: role,
      credentials: credentials.trim() || null,
      npi_number: cleanNpi || null,
      avatar_url: av
    });
    showToast('Clinician details saved');
  };

  return (
    <div
      className="adm-modal-backdrop open"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="adm-modal wide">
        <div className="adm-modal-head">
          <div>
            <h2 className="adm-modal-title">
              {derm.name}
              <span className={`adm-badge ${derm.approved ? 'adm-badge-default' : 'adm-badge-secondary'}`}>
                {derm.approved ? 'Approved' : 'Pending Approval'}
              </span>
              <span className="adm-badge adm-badge-outline" style={{ textTransform: 'capitalize' }}>
                {derm.account_type}
              </span>
            </h2>
            <p className="adm-modal-subtitle">Comprehensive provider profile, activity, and signed agreements.</p>
          </div>
          <button type="button" className="adm-modal-close" aria-label="Close" onClick={onClose}>
            {AdminIcons.x}
          </button>
        </div>

        <div className="adm-modal-body space-y-4">
          <div className="grid-4">
            <div className="adm-card" style={{ padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>Total Cases</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }} className="tabular-nums">{stats.total}</div>
            </div>
            <div className="adm-card" style={{ padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>Pending</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }} className="tabular-nums">{stats.pending}</div>
            </div>
            <div className="adm-card" style={{ padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>Reviewed</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }} className="tabular-nums">{stats.reviewed}</div>
            </div>
            <div className="adm-card" style={{ padding: '0.75rem 1rem' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>Do-Over</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }} className="tabular-nums">{stats.doOver}</div>
            </div>
          </div>

          <div className="adm-card">
            <div className="adm-card-header" style={{ paddingBottom: '0.5rem' }}>
              <h3 className="adm-card-title" style={{ fontSize: '0.875rem' }}>
                {AdminIcons.shieldCheck} Identity &amp; Credentials
              </h3>
            </div>
            <div className="adm-card-body">
              <DetailRow label="Full Name">{derm.name}</DetailRow>
              {derm.license_number && <DetailRow label="License Number">{derm.license_number}</DetailRow>}
              <DetailRow label="User ID">
                <code className="font-mono" style={{ fontSize: '0.75rem' }}>{derm.id}</code>
              </DetailRow>
              <DetailRow label="Account Type">
                <span style={{ textTransform: 'capitalize' }}>{derm.account_type}</span>
              </DetailRow>
              <DetailRow label="Approved">{derm.approved ? 'Yes' : 'No'}</DetailRow>
              {derm.created_at && (
                <DetailRow label="Account Created">{new Date(derm.created_at).toLocaleString()}</DetailRow>
              )}
            </div>
          </div>

          <section className="space-y-4" style={{ borderTop: '1px solid var(--adm-border)', paddingTop: '1rem' }}>
            <h3 style={{ fontWeight: 600, fontSize: '1rem' }}>Clinical role &amp; credentials</h3>
            <div>
              <label className="adm-label" htmlFor="qt-role">Clinical role</label>
              <select
                id="qt-role"
                className="adm-select"
                style={{ minHeight: '44px' }}
                value={role}
                onChange={(e) => setRole(e.target.value as AdminDermatologist['clinical_role'])}
              >
                {CLINICAL_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="grid-2">
              <div>
                <label className="adm-label" htmlFor="qt-cred">Credentials</label>
                <input
                  id="qt-cred"
                  className="adm-input"
                  style={{ minHeight: '44px' }}
                  value={credentials}
                  onChange={(e) => setCredentials(e.target.value)}
                />
              </div>
              <div>
                <label className="adm-label" htmlFor="qt-npi">NPI number</label>
                <input
                  id="qt-npi"
                  className="adm-input"
                  style={{ minHeight: '44px' }}
                  inputMode="numeric"
                  maxLength={10}
                  value={npiNumber}
                  onChange={(e) => setNpiNumber(e.target.value)}
                />
              </div>
              <div>
                <label className="adm-label" htmlFor="qt-avatar">Profile image link</label>
                <input
                  id="qt-avatar"
                  className="adm-input"
                  style={{ minHeight: '44px' }}
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                />
              </div>
            </div>
            <button type="button" className="adm-btn adm-btn-primary adm-btn-lg" onClick={handleSaveClinician}>
              Save clinician details
            </button>
          </section>

          {org && (
            <OrgOrOfficeSettingsSection
              entity={org}
              isOffice={false}
              scopeId={`pd-og-${derm.id}`}
              onSave={(patch) => onSaveOrgSettings(org.id, patch)}
              showToast={showToast}
            />
          )}

          <div className="adm-card">
            <div className="adm-card-header" style={{ paddingBottom: '0.5rem' }}>
              <h3 className="adm-card-title" style={{ fontSize: '0.875rem' }}>{AdminIcons.mail} Contact</h3>
            </div>
            <div className="adm-card-body">
              <DetailRow label="Email">
                {derm.email || <span style={{ color: 'var(--adm-muted-fg)', fontStyle: 'italic' }}>Pending email</span>}
              </DetailRow>
              {derm.phone && <DetailRow label="Phone">{derm.phone}</DetailRow>}
            </div>
          </div>

          <div className="adm-card">
            <div className="adm-card-header" style={{ paddingBottom: '0.5rem' }}>
              <h3 className="adm-card-title" style={{ fontSize: '0.875rem' }}>
                {AdminIcons.pin} Practice Location
              </h3>
            </div>
            <div className="adm-card-body">
              {derm.office_address && <DetailRow label="Office Address">{derm.office_address}</DetailRow>}
              {derm.zip_code && <DetailRow label="Zip Code">{derm.zip_code}</DetailRow>}
              {derm.latitude != null && derm.longitude != null && (
                <DetailRow label="Coordinates">
                  {derm.latitude.toFixed(4)}, {derm.longitude.toFixed(4)}
                </DetailRow>
              )}
            </div>
          </div>

          <div className="adm-card">
            <div className="adm-card-header" style={{ paddingBottom: '0.5rem' }}>
              <h3 className="adm-card-title" style={{ fontSize: '0.875rem' }}>
                {AdminIcons.clockLg} Business Hours
              </h3>
            </div>
            <div className="adm-card-body">
              {derm.business_hours_start && derm.business_hours_end && (
                <DetailRow label="Hours">
                  {derm.business_hours_start} – {derm.business_hours_end}
                </DetailRow>
              )}
              {derm.business_days && derm.business_days.length > 0 && (
                <DetailRow label="Days">
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', justifyContent: 'flex-end' }}>
                    {derm.business_days.map((d) => (
                      <span key={d} className="adm-badge adm-badge-secondary">{d}</span>
                    ))}
                  </div>
                </DetailRow>
              )}
            </div>
          </div>

          <div className="adm-card">
            <div className="adm-card-header" style={{ paddingBottom: '0.5rem' }}>
              <h3 className="adm-card-title" style={{ fontSize: '0.875rem' }}>Insurance Accepted</h3>
            </div>
            <div className="adm-card-body">
              {derm.insurance_accepted && derm.insurance_accepted.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {derm.insurance_accepted.map((ins) => (
                    <span key={ins} className="adm-badge adm-badge-outline">{ins}</span>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)', fontStyle: 'italic' }}>
                  None specified
                </p>
              )}
            </div>
          </div>

          {org && (
            <div className="adm-card">
              <div className="adm-card-header" style={{ paddingBottom: '0.5rem' }}>
                <h3 className="adm-card-title" style={{ fontSize: '0.875rem' }}>
                  {AdminIcons.building} Organization
                </h3>
              </div>
              <div className="adm-card-body">
                <DetailRow label="Name">{org.name}</DetailRow>
                {org.address && <DetailRow label="Address">{org.address}</DetailRow>}
                {org.allowed_domain && <DetailRow label="Allowed Domain">{org.allowed_domain}</DetailRow>}
                {org.join_code && (
                  <DetailRow label="Join Code">
                    <code className="font-mono" style={{ fontSize: '0.75rem' }}>{org.join_code}</code>
                  </DetailRow>
                )}
              </div>
            </div>
          )}

          <div className="adm-card">
            <div className="adm-card-header" style={{ paddingBottom: '0.5rem' }}>
              <h3 className="adm-card-title" style={{ fontSize: '0.875rem' }}>
                {AdminIcons.fileText} Provider Agreement Acceptance Records
              </h3>
            </div>
            <div className="adm-card-body">
              {agreements.length === 0 ? (
                <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)', fontStyle: 'italic' }}>
                  No acceptance record on file.
                </p>
              ) : (
                <div className="space-y-3">
                  {agreements.map((y, j) => (
                    <div
                      key={y.id}
                      style={{
                        border: '1px solid var(--adm-border)',
                        borderRadius: '8px',
                        padding: '0.75rem',
                        fontSize: '0.75rem',
                        background: 'rgba(241,245,249,0.4)'
                      }}
                      className="space-y-2"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span className="adm-badge adm-badge-default" style={{ fontSize: '10px' }}>
                          {j === 0 ? 'Most Recent' : `#${agreements.length - j}`}
                        </span>
                        <span style={{ color: 'var(--adm-muted-fg)' }}>
                          {new Date(y.accepted_at).toLocaleString()}
                        </span>
                      </div>
                      <DetailRow label="Acceptance ID">
                        <code className="font-mono" style={{ fontSize: '10px' }}>{y.id}</code>
                      </DetailRow>
                      <DetailRow label="Email at acceptance">{y.email}</DetailRow>
                      <DetailRow label="Agreement version">{y.agreement_version}</DetailRow>
                      <DetailRow label="Terms version">{y.terms_version}</DetailRow>
                      <DetailRow label="Account type">{y.account_type}</DetailRow>
                      {y.org_name && <DetailRow label="Organization">{y.org_name}</DetailRow>}
                      <DetailRow label="IP address">
                        {y.ip_address ? (
                          <code>{y.ip_address}</code>
                        ) : (
                          <span style={{ fontStyle: 'italic', color: 'var(--adm-muted-fg)' }}>not captured</span>
                        )}
                      </DetailRow>
                      <DetailRow label="User agent">
                        <span className="break-all">{y.user_agent}</span>
                      </DetailRow>
                      <DetailRow label="Locale">{y.locale}</DetailRow>
                      <DetailRow label="Referrer">{y.referrer}</DetailRow>
                      <DetailRow label="Signature method">{y.signature_method}</DetailRow>
                      <div style={{ borderTop: '1px solid var(--adm-border)', paddingTop: '0.5rem' }}>
                        <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Acknowledgement statement shown:</p>
                        <p style={{ fontStyle: 'italic', background: '#FFFFFF', border: '1px solid var(--adm-border)', borderRadius: '6px', padding: '0.5rem' }}>
                          {y.acknowledgement_text}
                        </p>
                      </div>
                      {y.provider_info_snapshot && (
                        <div style={{ border: '1px solid var(--adm-border)', borderRadius: '6px', background: '#FFFFFF', padding: '0.5rem' }}>
                          <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Auto-populated values shown to provider:</p>
                          <div>
                            <span style={{ color: 'var(--adm-muted-fg)' }}>Provider Entity Name:</span>{' '}
                            {y.provider_info_snapshot.entityName || '—'}
                          </div>
                          <div>
                            <span style={{ color: 'var(--adm-muted-fg)' }}>Practice Name:</span>{' '}
                            {y.provider_info_snapshot.practiceName || '—'}
                          </div>
                          <div>
                            <span style={{ color: 'var(--adm-muted-fg)' }}>Primary Contact Name:</span>{' '}
                            {y.provider_info_snapshot.contactName || '—'}
                          </div>
                          <div>
                            <span style={{ color: 'var(--adm-muted-fg)' }}>Primary Contact Phone:</span>{' '}
                            {y.provider_info_snapshot.contactPhone || '—'}
                          </div>
                          <div>
                            <span style={{ color: 'var(--adm-muted-fg)' }}>Primary Contact Email:</span>{' '}
                            {y.provider_info_snapshot.contactEmail || '—'}
                          </div>
                          <div>
                            <span style={{ color: 'var(--adm-muted-fg)' }}>Provider Notice Email:</span>{' '}
                            {y.provider_info_snapshot.noticeEmail || '—'}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SetEmailModalProps {
  derm: AdminDermatologist;
  onClose: () => void;
  onSetEmail: (dermId: string, email: string) => void;
  onCopy: (text: string) => void;
}

const SetEmailModal: React.FC<SetEmailModalProps> = ({ derm, onClose, onSetEmail, onCopy }) => {
  const [emailVal, setEmailVal] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [resultObj, setResultObj] = useState<{ email: string; tempPassword: string } | null>(null);

  const handleSave = () => {
    const clean = emailVal.trim();
    if (!/^\S+@\S+\.\S+$/.test(clean)) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    const tp = genTempPassword();
    onSetEmail(derm.id, clean);
    setResultObj({ email: clean, tempPassword: tp });
    setErrorMsg('');
  };

  return (
    <div
      className="adm-modal-backdrop open"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="adm-modal">
        <div className="adm-modal-head">
          <div>
            <h2 className="adm-modal-title">Set email for {derm.name}</h2>
            <p className="adm-modal-subtitle">Their offices and settings stay as they are. No email is sent.</p>
          </div>
          <button type="button" className="adm-modal-close" aria-label="Close" onClick={onClose}>
            {AdminIcons.x}
          </button>
        </div>

        <div className="adm-modal-body space-y-4">
          {resultObj ? (
            <>
              <p style={{ fontSize: '0.875rem' }}>Share these sign-in details privately. The password is shown only once.</p>
              <dl className="space-y-2" style={{ fontSize: '0.875rem' }}>
                <div>
                  <dt style={{ color: 'var(--adm-muted-fg)' }}>Email</dt>
                  <dd className="break-all">{resultObj.email}</dd>
                </div>
                <div>
                  <dt style={{ color: 'var(--adm-muted-fg)' }}>Temporary password</dt>
                  <dd className="font-mono">{resultObj.tempPassword}</dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <div>
                <label className="adm-label" htmlFor="se-email">Email</label>
                <input
                  id="se-email"
                  className="adm-input"
                  type="email"
                  autoFocus
                  value={emailVal}
                  onChange={(e) => setEmailVal(e.target.value)}
                  placeholder="clinician@practice.com"
                />
              </div>
              {errorMsg && (
                <p role="alert" className="adm-text-destructive" style={{ fontSize: '0.875rem' }}>
                  {errorMsg}
                </p>
              )}
            </>
          )}
        </div>

        <div className="adm-modal-foot" style={{ justifyContent: resultObj ? 'space-between' : 'flex-end' }}>
          {resultObj ? (
            <>
              <button
                type="button"
                className="adm-btn adm-btn-outline"
                onClick={() => onCopy(`${resultObj.email} / ${resultObj.tempPassword}`)}
              >
                {AdminIcons.copy} Copy
              </button>
              <button type="button" className="adm-btn adm-btn-primary" onClick={onClose}>
                Done
              </button>
            </>
          ) : (
            <>
              <button type="button" className="adm-btn adm-btn-outline" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="adm-btn adm-btn-primary" onClick={handleSave}>
                Save
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface AdminDermatologistsTabProps {
  dermatologists: AdminDermatologist[];
  organizations: AdminOrganization[];
  submissions: AdminSubmission[];
  demoMode: boolean;
  onOpenDerm: (dermId: string) => void;
  onSetEmail: (dermId: string, email: string) => void;
  onToggleAccepting: (dermId: string) => void;
  onDelete: (dermId: string) => void;
  onCopy: (text: string) => void;
}

export const AdminDermatologistsTab: React.FC<AdminDermatologistsTabProps> = ({
  dermatologists,
  organizations,
  submissions,
  demoMode,
  onOpenDerm,
  onSetEmail,
  onToggleAccepting,
  onDelete,
  onCopy
}) => {
  const [setEmailTargetId, setSetEmailTargetId] = useState<string | null>(null);

  const orgMap = new Map(organizations.map((o) => [o.id, o]));
  const counts: Record<string, number> = {};
  submissions.forEach((s) => {
    if (s.assigned_derm_id) counts[s.assigned_derm_id] = (counts[s.assigned_derm_id] || 0) + 1;
  });

  const emailTargetDerm = setEmailTargetId ? dermatologists.find((d) => d.id === setEmailTargetId) || null : null;

  return (
    <>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Organization</th>
              <th>Zip Code</th>
              <th>Address</th>
              <th>Submissions</th>
              <th>New submissions</th>
              {demoMode && <th style={{ width: '3rem' }} />}
            </tr>
          </thead>
          <tbody>
            {dermatologists.map((m) => {
              const org = m.organization_id ? orgMap.get(m.organization_id) : undefined;
              return (
                <tr key={m.id} className="clickable" onClick={() => onOpenDerm(m.id)}>
                  <td style={{ fontWeight: 500 }}>
                    <div>{m.name}</div>
                    {m.pending_email && (
                      <div
                        style={{ marginTop: '0.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="adm-badge adm-badge-outline">Pending email</span>
                        <button
                          type="button"
                          className="adm-btn adm-btn-outline adm-btn-sm"
                          style={{ height: '28px', minHeight: '28px', padding: '0 0.6rem', fontSize: '0.75rem' }}
                          onClick={() => setSetEmailTargetId(m.id)}
                        >
                          Set email
                        </button>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className="adm-badge adm-badge-outline">{m.account_type}</span>
                  </td>
                  <td>{org ? org.name : '—'}</td>
                  <td>{m.zip_code || '—'}</td>
                  <td className="truncate" style={{ maxWidth: '12rem' }}>{m.office_address || '—'}</td>
                  <td style={{ fontWeight: 600 }} className="tabular-nums">{counts[m.id] || 0}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                      <AdmSwitch
                        checked={m.accepting_submissions}
                        label={`New submissions for ${m.name}`}
                        onToggle={() => onToggleAccepting(m.id)}
                      />
                      <span style={{ color: m.accepting_submissions ? 'var(--adm-fg)' : 'var(--adm-muted-fg)' }}>
                        {m.accepting_submissions ? 'Receiving' : 'Paused'}
                      </span>
                    </label>
                  </td>
                  {demoMode && (
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-icon adm-text-destructive"
                        onClick={() => {
                          if (!window.confirm(`Are you sure you want to delete ${m.name}? This cannot be undone.`)) {
                            return;
                          }
                          onDelete(m.id);
                        }}
                      >
                        {AdminIcons.trash}
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
            {dermatologists.length === 0 && (
              <tr>
                <td colSpan={demoMode ? 8 : 7} style={{ textAlign: 'center', color: 'var(--adm-muted-fg)', padding: '2rem' }}>
                  No dermatologists found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {emailTargetDerm && (
        <SetEmailModal
          derm={emailTargetDerm}
          onClose={() => setSetEmailTargetId(null)}
          onSetEmail={onSetEmail}
          onCopy={onCopy}
        />
      )}
    </>
  );
};
