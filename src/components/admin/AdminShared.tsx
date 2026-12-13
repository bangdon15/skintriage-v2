import React, { useEffect, useState } from 'react';
import {
  AdminMaterialLink,
  ConfirmDialogSpec,
  isValidHttps,
  parseZips
} from './adminData';

export const AdminIcons = {
  trash: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  ),
  pencil: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
    </svg>
  ),
  clock: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  clockLg: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  alert: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  ),
  alertLg: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  ),
  check: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  ),
  x: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  ),
  building: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="16" height="20" x="4" y="2" rx="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01" />
      <path d="M16 6h.01" />
      <path d="M12 6h.01" />
      <path d="M12 10h.01" />
      <path d="M12 14h.01" />
      <path d="M16 10h.01" />
      <path d="M16 14h.01" />
      <path d="M8 10h.01" />
      <path d="M8 14h.01" />
    </svg>
  ),
  shieldCheck: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  ),
  phone: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  ),
  pin: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  mail: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  ),
  fileText: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </svg>
  ),
  userPlus: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="19" x2="19" y1="8" y2="14" />
      <line x1="22" x2="16" y1="11" y2="11" />
    </svg>
  ),
  download: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  ),
  copy: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  ),
  plus: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  ),
  arrowLeft: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  )
};

interface AdmSwitchProps {
  id?: string;
  checked: boolean;
  label?: string;
  danger?: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

export const AdmSwitch: React.FC<AdmSwitchProps> = ({ id, checked, label, danger, disabled, onToggle }) => (
  <button
    type="button"
    role="switch"
    id={id}
    className={`adm-switch ${danger ? 'danger' : ''}`}
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onToggle}
  >
    <span className="adm-switch-thumb" />
  </button>
);

interface ConfirmDialogProps {
  spec: ConfirmDialogSpec | null;
  onClose: () => void;
}

export const ConfirmDialogModal: React.FC<ConfirmDialogProps> = ({ spec, onClose }) => {
  if (!spec) return null;
  return (
    <div
      className="adm-modal-backdrop open"
      style={{ zIndex: 160 }}
      role="alertdialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="adm-modal">
        <div className="adm-modal-head">
          <div>
            <h2 className="adm-modal-title">{spec.title}</h2>
            {spec.description && <p className="adm-modal-subtitle">{spec.description}</p>}
          </div>
        </div>
        <div className="adm-modal-foot">
          <button type="button" className="adm-btn adm-btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={`adm-btn ${spec.destructive ? 'adm-btn-destructive' : 'adm-btn-primary'}`}
            onClick={() => {
              onClose();
              spec.onConfirm();
            }}
          >
            {spec.confirmLabel || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface TempPasswordModalProps {
  info: { email: string; tempPassword: string } | null;
  onClose: () => void;
  onCopy: (text: string) => void;
}

export const TempPasswordModal: React.FC<TempPasswordModalProps> = ({ info, onClose, onCopy }) => {
  if (!info) return null;
  return (
    <div
      className="adm-modal-backdrop open"
      style={{ zIndex: 155 }}
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="adm-modal">
        <div className="adm-modal-head">
          <div>
            <h2 className="adm-modal-title">Temporary password created</h2>
            <p className="adm-modal-subtitle">Share this privately. Shown once. No email was sent.</p>
          </div>
        </div>
        <div className="adm-modal-body">
          <dl className="space-y-2" style={{ fontSize: '0.875rem' }}>
            <div>
              <dt style={{ color: 'var(--adm-muted-fg)' }}>Email</dt>
              <dd className="break-all">{info.email}</dd>
            </div>
            <div>
              <dt style={{ color: 'var(--adm-muted-fg)' }}>Temporary password</dt>
              <dd className="font-mono">{info.tempPassword}</dd>
            </div>
          </dl>
        </div>
        <div className="adm-modal-foot">
          <button
            type="button"
            className="adm-btn adm-btn-outline"
            onClick={() => onCopy(`${info.email} / ${info.tempPassword}`)}
          >
            {AdminIcons.copy} Copy
          </button>
          <button type="button" className="adm-btn adm-btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

interface BookingEntity {
  id: string;
  customer_service_email: string;
  booking_link_in_person: string;
  booking_link_telehealth: string;
  service_zips: string[];
  materials_links?: AdminMaterialLink[];
}

interface OrgOrOfficeSettingsSectionProps {
  entity: BookingEntity;
  isOffice: boolean;
  scopeId: string;
  onSave: (patch: {
    customer_service_email: string;
    booking_link_in_person: string;
    booking_link_telehealth: string;
    service_zips: string[];
    materials_links?: AdminMaterialLink[];
  }) => void;
  showToast: (title: string, description?: string, variant?: 'default' | 'destructive') => void;
}

export const OrgOrOfficeSettingsSection: React.FC<OrgOrOfficeSettingsSectionProps> = ({
  entity,
  isOffice,
  scopeId,
  onSave,
  showToast
}) => {
  const [csEmail, setCsEmail] = useState(entity.customer_service_email || '');
  const [inPerson, setInPerson] = useState(entity.booking_link_in_person || '');
  const [telehealth, setTelehealth] = useState(entity.booking_link_telehealth || '');
  const [zipsRaw, setZipsRaw] = useState((entity.service_zips || []).join(', '));
  const [mats, setMats] = useState<AdminMaterialLink[]>(() =>
    !isOffice ? (entity.materials_links || []).map((x) => ({ ...x })) : []
  );

  useEffect(() => {
    setCsEmail(entity.customer_service_email || '');
    setInPerson(entity.booking_link_in_person || '');
    setTelehealth(entity.booking_link_telehealth || '');
    setZipsRaw((entity.service_zips || []).join(', '));
    setMats(!isOffice ? (entity.materials_links || []).map((x) => ({ ...x })) : []);
  }, [entity, isOffice]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      showToast('Choose a file up to 10MB', '', 'destructive');
      return;
    }
    setMats((prev) => [
      ...prev,
      { title: f.name, url: '', storage_path: `${entity.id}/${f.name}`, kind: 'educational' }
    ]);
    showToast('Resource uploaded. Save practice settings to include it with results.');
  };

  const handleSave = () => {
    try {
      const cs = csEmail.trim();
      if (cs && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cs)) {
        throw new Error('Enter a valid customer-service email');
      }
      const inP = isValidHttps(inPerson);
      const tele = isValidHttps(telehealth);
      const zips = parseZips(zipsRaw);

      let validatedMats: AdminMaterialLink[] | undefined;
      if (!isOffice) {
        validatedMats = mats.map((m) => {
          if (!m.title || !m.title.trim()) throw new Error('Each material needs a title');
          if (m.storage_path) return { ...m, title: m.title.trim(), url: '' };
          const u = isValidHttps(m.url);
          if (!u) throw new Error('Each linked material needs an HTTPS link');
          return { ...m, title: m.title.trim(), url: u };
        });
      }

      onSave({
        customer_service_email: cs,
        booking_link_in_person: inP,
        booking_link_telehealth: tele,
        service_zips: zips,
        ...(isOffice ? {} : { materials_links: validatedMats })
      });
      showToast('Practice settings saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save practice settings', '', 'destructive');
    }
  };

  return (
    <section className="space-y-4" style={{ borderTop: '1px solid var(--adm-border)', paddingTop: '1rem' }}>
      <h3 style={{ fontWeight: 600, fontSize: '1rem' }}>
        {isOffice ? 'Office booking & service settings' : 'Practice booking & service settings'}
      </h3>
      <div className="grid-2">
        <div>
          <label className="adm-label" htmlFor={`${scopeId}-cs`}>Customer-service email</label>
          <input
            className="adm-input"
            style={{ minHeight: '44px' }}
            id={`${scopeId}-cs`}
            type="email"
            value={csEmail}
            onChange={(e) => setCsEmail(e.target.value)}
          />
        </div>
        <div>
          <label className="adm-label" htmlFor={`${scopeId}-inperson`}>In-person booking link</label>
          <input
            className="adm-input"
            style={{ minHeight: '44px' }}
            id={`${scopeId}-inperson`}
            type="url"
            value={inPerson}
            onChange={(e) => setInPerson(e.target.value)}
          />
        </div>
        <div>
          <label className="adm-label" htmlFor={`${scopeId}-tele`}>Telehealth booking link</label>
          <input
            className="adm-input"
            style={{ minHeight: '44px' }}
            id={`${scopeId}-tele`}
            type="url"
            value={telehealth}
            onChange={(e) => setTelehealth(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className="adm-label" htmlFor={`${scopeId}-zips`}>Service ZIP codes (optional)</label>
        <input
          className="adm-input"
          style={{ minHeight: '44px' }}
          id={`${scopeId}-zips`}
          value={zipsRaw}
          onChange={(e) => setZipsRaw(e.target.value)}
          placeholder="34102, 34103"
        />
      </div>
      {!isOffice && (
        <>
          <div className="space-y-4">
            <h4 style={{ fontWeight: 500, fontSize: '0.9375rem' }}>Educational &amp; promotional materials</h4>
            <div className="space-y-3">
              {mats.map((m, idx) => (
                <div
                  key={idx}
                  className="grid-2"
                  style={{ borderBottom: '1px solid var(--adm-border)', paddingBottom: '0.85rem', alignItems: 'end' }}
                >
                  <div>
                    <label className="adm-label" htmlFor={`${scopeId}-title-${idx}`}>Title</label>
                    <input
                      className="adm-input"
                      style={{ minHeight: '44px' }}
                      id={`${scopeId}-title-${idx}`}
                      value={m.title || ''}
                      onChange={(e) =>
                        setMats((prev) => prev.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it)))
                      }
                    />
                  </div>
                  <div>
                    <label className="adm-label" htmlFor={`${scopeId}-url-${idx}`}>
                      {m.storage_path ? 'Uploaded resource' : 'Material link'}
                    </label>
                    {m.storage_path ? (
                      <p style={{ fontSize: '0.875rem', minHeight: '44px', display: 'flex', alignItems: 'center' }}>
                        Private download included with signed-in results
                      </p>
                    ) : (
                      <input
                        className="adm-input"
                        style={{ minHeight: '44px' }}
                        id={`${scopeId}-url-${idx}`}
                        type="url"
                        value={m.url || ''}
                        onChange={(e) =>
                          setMats((prev) => prev.map((it, i) => (i === idx ? { ...it, url: e.target.value } : it)))
                        }
                      />
                    )}
                  </div>
                  <div>
                    <select
                      className="adm-select"
                      style={{ minHeight: '44px' }}
                      aria-label="Material type"
                      value={m.kind}
                      onChange={(e) =>
                        setMats((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, kind: e.target.value as 'educational' | 'promotional' } : it
                          )
                        )
                      }
                    >
                      <option value="educational">Educational</option>
                      <option value="promotional">Promotional</option>
                    </select>
                  </div>
                  <div>
                    <button
                      type="button"
                      className="adm-btn adm-btn-ghost adm-btn-icon-lg adm-text-destructive"
                      aria-label="Remove material"
                      title="Remove material"
                      onClick={() => setMats((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      {AdminIcons.trash}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="adm-btn adm-btn-outline adm-btn-lg"
              onClick={() => setMats((prev) => [...prev, { title: '', url: '', kind: 'educational' }])}
            >
              {AdminIcons.plus} Add material
            </button>
          </div>
          <div>
            <label className="adm-label" htmlFor={`${scopeId}-upload`}>
              Upload a practice resource (PDF, JPEG, PNG or WebP; up to 10MB)
            </label>
            <input
              className="adm-input"
              style={{ minHeight: '44px', paddingTop: '0.5rem' }}
              id={`${scopeId}-upload`}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
            />
          </div>
        </>
      )}
      <div>
        <button type="button" className="adm-btn adm-btn-primary adm-btn-lg" onClick={handleSave}>
          {isOffice ? 'Save office settings' : 'Save practice settings'}
        </button>
      </div>
    </section>
  );
};
