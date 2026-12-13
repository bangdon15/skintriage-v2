import React, { useState } from 'react';
import {
  AdminDermLocationLink,
  AdminDermatologist,
  AdminMaterialLink,
  AdminOpsAccount,
  AdminOrganization,
  AdminPracticeLocation,
  CLINICAL_ROLES,
  ConfirmDialogSpec,
  genTempPassword,
  parseZips,
  uuid8
} from './adminData';
import { AdminIcons, AdmSwitch, OrgOrOfficeSettingsSection } from './AdminShared';

const WIZARD_STEPS = ['Practice', 'Offices', 'Clinicians', 'Review'];

interface CreatedAccountSummary {
  name: string;
  kind: 'operations' | 'clinician';
  email: string;
  pending_email: boolean;
  temp_password: string;
}

export interface OnboardPracticePayload {
  org: AdminOrganization;
  opsAccount: AdminOpsAccount | null;
  locations: AdminPracticeLocation[];
  clinicians: AdminDermatologist[];
  dermLinks: AdminDermLocationLink[];
}

interface OnboardWizardModalProps {
  onClose: () => void;
  onCreated: (payload: OnboardPracticePayload) => void;
  onCopy: (text: string) => void;
}

const OnboardPracticeWizardModal: React.FC<OnboardWizardModalProps> = ({ onClose, onCreated, onCopy }) => {
  const [step, setStep] = useState(0);
  const [prac, setPrac] = useState({
    name: '',
    address: '',
    customer_service_email: '',
    booking_link_in_person: '',
    booking_link_telehealth: '',
    zips: ''
  });
  const [ops, setOps] = useState({ enabled: true, email: '', name: '' });
  const [offices, setOffices] = useState([
    { key: uuid8(), name: '', address: '', zip_code: '', phone: '', zips: '' }
  ]);
  const [clinicians, setClinicians] = useState<
    Array<{
      name: string;
      clinical_role: 'physician' | 'physician_assistant' | 'nurse_practitioner';
      credentials: string;
      npi_number: string;
      email: string;
      tbd: boolean;
      location_keys: string[];
    }>
  >([{ name: '', clinical_role: 'physician_assistant', credentials: 'PA-C', npi_number: '', email: '', tbd: false, location_keys: [] }]);
  const [errMsg, setErrMsg] = useState('');
  const [result, setResult] = useState<{ orgId: string; accounts: CreatedAccountSummary[] } | null>(null);

  const validateStep = (idx: number): string => {
    if (idx === 0) {
      if (prac.name.trim().length < 2 || prac.address.trim().length < 2) {
        return 'Enter the practice name and main address.';
      }
      if (prac.booking_link_in_person && !/^https:\/\/\S+$/.test(prac.booking_link_in_person)) {
        return 'Booking links must start with https://';
      }
      if (prac.booking_link_telehealth && !/^https:\/\/\S+$/.test(prac.booking_link_telehealth)) {
        return 'Booking links must start with https://';
      }
      if (ops.enabled && !/^\S+@\S+\.\S+$/.test(ops.email)) {
        return 'Enter the operations login email.';
      }
      try {
        parseZips(prac.zips);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid ZIP';
      }
    }
    if (idx === 1) {
      for (const o of offices) {
        if (!o.name.trim() || o.address.trim().length < 2 || !/^\d{5}$/.test(o.zip_code)) {
          return 'Each office needs a name, address and five-digit ZIP.';
        }
        try {
          parseZips(o.zips);
        } catch (e) {
          return e instanceof Error ? e.message : 'Invalid office ZIP';
        }
      }
    }
    if (idx === 2) {
      for (const c of clinicians) {
        if (c.name.trim().length < 2) return 'Each clinician needs a name.';
        if (c.npi_number && !/^\d{10}$/.test(c.npi_number)) return `NPI for ${c.name} must be 10 digits.`;
        if (!c.tbd && !/^\S+@\S+\.\S+$/.test(c.email)) return `Enter an email for ${c.name} or mark it TBD.`;
        if (!c.location_keys.length) return `Assign ${c.name} to at least one office.`;
      }
    }
    return '';
  };

  const handleContinue = () => {
    if (step < 3) {
      const err = validateStep(step);
      setErrMsg(err);
      if (err) return;
      if (step === 1) {
        const validKeys = new Set(offices.map((o) => o.key));
        setClinicians((prev) =>
          prev.map((c) => {
            const kept = c.location_keys.filter((k) => validKeys.has(k));
            return { ...c, location_keys: kept.length ? kept : offices.map((o) => o.key) };
          })
        );
      }
      setStep((s) => s + 1);
      return;
    }

    const orgId = 'org-' + uuid8();
    const adminUserId = ops.enabled ? 'ops-' + uuid8() : null;
    const newOrg: AdminOrganization = {
      id: orgId,
      name: prac.name.trim(),
      address: prac.address.trim(),
      allowed_domain: '',
      join_code: 'JOIN-' + uuid8().slice(0, 4).toUpperCase(),
      accepting_submissions: false,
      approved: true,
      admin_user_id: adminUserId,
      created_at: new Date().toISOString(),
      customer_service_email: prac.customer_service_email.trim(),
      booking_link_in_person: prac.booking_link_in_person.trim(),
      booking_link_telehealth: prac.booking_link_telehealth.trim(),
      service_zips: parseZips(prac.zips),
      materials_links: []
    };

    const accounts: CreatedAccountSummary[] = [];
    let opsAccount: AdminOpsAccount | null = null;
    if (ops.enabled && adminUserId) {
      const tp = genTempPassword();
      opsAccount = {
        user_id: adminUserId,
        organization_id: orgId,
        email: ops.email.trim(),
        name: ops.name.trim(),
        role: 'owner',
        last_sign_in_at: null,
        agreement: null
      };
      accounts.push({
        name: ops.name.trim() || 'Operations',
        kind: 'operations',
        email: ops.email.trim(),
        pending_email: false,
        temp_password: tp
      });
    }

    const keyToLocId: Record<string, string> = {};
    const newLocations: AdminPracticeLocation[] = offices.map((o, i) => {
      const lid = 'loc-' + uuid8();
      keyToLocId[o.key] = lid;
      return {
        id: lid,
        organization_id: orgId,
        name: o.name.trim(),
        address: o.address.trim(),
        zip_code: o.zip_code,
        phone: o.phone.trim(),
        active: true,
        latitude: 28.5383 + i * 0.12,
        longitude: -81.3792 - i * 0.12,
        customer_service_email: '',
        booking_link_in_person: '',
        booking_link_telehealth: '',
        service_zips: parseZips(o.zips),
        appointment_clinician_policy: 'different_allowed',
        designated_appointment_clinicians: null
      };
    });

    const newClinicians: AdminDermatologist[] = [];
    const newLinks: AdminDermLocationLink[] = [];
    clinicians.forEach((c) => {
      const did = 'derm-' + uuid8();
      const firstLoc = newLocations.find((l) => l.id === keyToLocId[c.location_keys[0]]);
      const tp = genTempPassword();
      newClinicians.push({
        id: did,
        name: c.name.trim(),
        email: c.tbd ? null : c.email.trim(),
        pending_email: c.tbd,
        account_type: 'practice',
        organization_id: orgId,
        clinical_role: c.clinical_role,
        credentials: c.credentials.trim() || null,
        npi_number: c.npi_number || null,
        avatar_url: '',
        license_number: 'Pending Verification',
        phone: firstLoc?.phone || '',
        office_address: firstLoc?.address || newOrg.address,
        zip_code: firstLoc?.zip_code || '',
        latitude: firstLoc ? firstLoc.latitude : null,
        longitude: firstLoc ? firstLoc.longitude : null,
        business_hours_start: '09:00',
        business_hours_end: '17:00',
        business_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        insurance_accepted: [],
        approved: true,
        accepting_submissions: false,
        created_at: new Date().toISOString(),
        agreements: []
      });
      c.location_keys.forEach((k) => {
        if (keyToLocId[k]) newLinks.push({ dermatologist_id: did, location_id: keyToLocId[k] });
      });
      accounts.push({
        name: c.name.trim(),
        kind: 'clinician',
        email: c.tbd ? '' : c.email.trim(),
        pending_email: c.tbd,
        temp_password: tp
      });
    });

    onCreated({
      org: newOrg,
      opsAccount,
      locations: newLocations,
      clinicians: newClinicians,
      dermLinks: newLinks
    });
    setResult({ orgId, accounts });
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
      <div className="adm-modal medium">
        <div className="adm-modal-head">
          <div>
            <h2 className="adm-modal-title">{result ? 'Practice onboarded' : 'Onboard practice'}</h2>
            <p className="adm-modal-subtitle">
              {result
                ? 'New submissions are paused for this practice and every clinician until you turn them on.'
                : `Step ${step + 1} of 4 · ${WIZARD_STEPS[step]}`}
            </p>
          </div>
          <button type="button" className="adm-modal-close" aria-label="Close" onClick={onClose}>
            {AdminIcons.x}
          </button>
        </div>

        <div className="adm-modal-body space-y-5">
          {result ? (
            <>
              <p style={{ fontSize: '0.875rem' }}>
                Share these temporary passwords privately. They are shown only once. No emails were sent.
              </p>
              <table className="adm-table" style={{ border: '1px solid var(--adm-border)', borderRadius: '6px' }}>
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Sign-in email</th>
                    <th>Temporary password</th>
                  </tr>
                </thead>
                <tbody>
                  {result.accounts.map((a, idx) => (
                    <tr key={idx}>
                      <td>
                        {a.name}
                        <div style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>
                          {a.kind === 'operations' ? 'Operations portal' : 'Clinician'}
                        </div>
                      </td>
                      <td className="break-all">
                        {a.pending_email ? (
                          <span style={{ color: 'var(--adm-muted-fg)' }}>Email pending</span>
                        ) : (
                          a.email
                        )}
                      </td>
                      <td className="font-mono">{a.temp_password}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="adm-btn adm-btn-outline"
                  onClick={() =>
                    onCopy(
                      result.accounts
                        .map(
                          (a) =>
                            `${a.name} (${a.kind}): ${a.pending_email ? 'email pending' : a.email} / ${a.temp_password}`
                        )
                        .join('\n')
                    )
                  }
                >
                  {AdminIcons.copy} Copy all
                </button>
                <button type="button" className="adm-btn adm-btn-primary" onClick={onClose}>
                  Done
                </button>
              </div>
            </>
          ) : (
            <>
              {step === 0 && (
                <div className="space-y-4">
                  <div>
                    <label className="adm-label" htmlFor="op-name">Practice name</label>
                    <input
                      id="op-name"
                      className="adm-input"
                      value={prac.name}
                      onChange={(e) => setPrac((p) => ({ ...p, name: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="adm-label" htmlFor="op-addr">Main address</label>
                    <input
                      id="op-addr"
                      className="adm-input"
                      value={prac.address}
                      onChange={(e) => setPrac((p) => ({ ...p, address: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="adm-label" htmlFor="op-cs">Customer-service email (optional)</label>
                    <input
                      id="op-cs"
                      className="adm-input"
                      type="email"
                      value={prac.customer_service_email}
                      onChange={(e) => setPrac((p) => ({ ...p, customer_service_email: e.target.value }))}
                    />
                  </div>
                  <div className="grid-2">
                    <div>
                      <label className="adm-label" htmlFor="op-book">In-person booking link</label>
                      <input
                        id="op-book"
                        className="adm-input"
                        placeholder="https://"
                        value={prac.booking_link_in_person}
                        onChange={(e) => setPrac((p) => ({ ...p, booking_link_in_person: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="adm-label" htmlFor="op-tele">Telehealth booking link</label>
                      <input
                        id="op-tele"
                        className="adm-input"
                        placeholder="https://"
                        value={prac.booking_link_telehealth}
                        onChange={(e) => setPrac((p) => ({ ...p, booking_link_telehealth: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="adm-label" htmlFor="op-zips">
                      Practice coverage ZIP codes (optional, comma separated)
                    </label>
                    <input
                      id="op-zips"
                      className="adm-input"
                      value={prac.zips}
                      onChange={(e) => setPrac((p) => ({ ...p, zips: e.target.value }))}
                    />
                  </div>
                  <div style={{ borderTop: '1px solid var(--adm-border)', paddingTop: '1rem' }} className="space-y-4">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                      <div>
                        <p style={{ fontWeight: 500 }}>Operations portal</p>
                        <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
                          A group login for office staff to manage cases. Turn off if cases go straight to the clinician.
                        </p>
                      </div>
                      <AdmSwitch
                        id="wz-ops-sw"
                        checked={ops.enabled}
                        label="Operations portal"
                        onToggle={() => setOps((o) => ({ ...o, enabled: !o.enabled }))}
                      />
                    </div>
                    {ops.enabled && (
                      <div className="grid-2">
                        <div>
                          <label className="adm-label" htmlFor="op-oemail">Operations login email</label>
                          <input
                            id="op-oemail"
                            className="adm-input"
                            type="email"
                            value={ops.email}
                            onChange={(e) => setOps((o) => ({ ...o, email: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label className="adm-label" htmlFor="op-oname">Manager name (optional)</label>
                          <input
                            id="op-oname"
                            className="adm-input"
                            value={ops.name}
                            onChange={(e) => setOps((o) => ({ ...o, name: e.target.value }))}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  {offices.map((o, idx) => (
                    <fieldset
                      key={o.key}
                      style={{ border: 'none', borderBottom: '1px solid var(--adm-border)', paddingBottom: '1rem' }}
                      className="space-y-3"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <legend style={{ fontWeight: 500 }}>Office {idx + 1}</legend>
                        {offices.length > 1 && (
                          <button
                            type="button"
                            className="adm-btn adm-btn-ghost adm-btn-icon adm-text-destructive"
                            aria-label={`Remove office ${idx + 1}`}
                            onClick={() => setOffices((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            {AdminIcons.trash}
                          </button>
                        )}
                      </div>
                      <div className="grid-2">
                        <div>
                          <label className="adm-label" htmlFor={`of-n-${idx}`}>Office name</label>
                          <input
                            id={`of-n-${idx}`}
                            className="adm-input"
                            placeholder="Naples"
                            value={o.name}
                            onChange={(e) =>
                              setOffices((prev) => prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)))
                            }
                          />
                        </div>
                        <div>
                          <label className="adm-label" htmlFor={`of-p-${idx}`}>Phone (optional)</label>
                          <input
                            id={`of-p-${idx}`}
                            className="adm-input"
                            value={o.phone}
                            onChange={(e) =>
                              setOffices((prev) => prev.map((it, i) => (i === idx ? { ...it, phone: e.target.value } : it)))
                            }
                          />
                        </div>
                      </div>
                      <div className="grid-2-zip">
                        <div>
                          <label className="adm-label" htmlFor={`of-a-${idx}`}>Address</label>
                          <input
                            id={`of-a-${idx}`}
                            className="adm-input"
                            value={o.address}
                            onChange={(e) =>
                              setOffices((prev) => prev.map((it, i) => (i === idx ? { ...it, address: e.target.value } : it)))
                            }
                          />
                        </div>
                        <div>
                          <label className="adm-label" htmlFor={`of-z-${idx}`}>ZIP</label>
                          <input
                            id={`of-z-${idx}`}
                            className="adm-input"
                            inputMode="numeric"
                            maxLength={5}
                            value={o.zip_code}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, '');
                              setOffices((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, zip_code: digits } : it))
                              );
                            }}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="adm-label" htmlFor={`of-s-${idx}`}>
                          Office coverage ZIP codes (optional, overrides practice list)
                        </label>
                        <input
                          id={`of-s-${idx}`}
                          className="adm-input"
                          value={o.zips}
                          onChange={(e) =>
                            setOffices((prev) => prev.map((it, i) => (i === idx ? { ...it, zips: e.target.value } : it)))
                          }
                        />
                      </div>
                    </fieldset>
                  ))}
                  <button
                    type="button"
                    className="adm-btn adm-btn-outline"
                    onClick={() =>
                      setOffices((prev) => [...prev, { key: uuid8(), name: '', address: '', zip_code: '', phone: '', zips: '' }])
                    }
                  >
                    {AdminIcons.plus} Add office
                  </button>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  {clinicians.map((c, idx) => (
                    <fieldset
                      key={idx}
                      style={{ border: 'none', borderBottom: '1px solid var(--adm-border)', paddingBottom: '1rem' }}
                      className="space-y-3"
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <legend style={{ fontWeight: 500 }}>Clinician {idx + 1}</legend>
                        {clinicians.length > 1 && (
                          <button
                            type="button"
                            className="adm-btn adm-btn-ghost adm-btn-icon adm-text-destructive"
                            aria-label={`Remove clinician ${idx + 1}`}
                            onClick={() => setClinicians((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            {AdminIcons.trash}
                          </button>
                        )}
                      </div>
                      <div className="grid-2">
                        <div>
                          <label className="adm-label" htmlFor={`cl-n-${idx}`}>Full name</label>
                          <input
                            id={`cl-n-${idx}`}
                            className="adm-input"
                            value={c.name}
                            onChange={(e) =>
                              setClinicians((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it))
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className="adm-label" htmlFor={`cl-r-${idx}`}>Role</label>
                          <select
                            id={`cl-r-${idx}`}
                            className="adm-select"
                            value={c.clinical_role}
                            onChange={(e) =>
                              setClinicians((prev) =>
                                prev.map((it, i) =>
                                  i === idx
                                    ? {
                                        ...it,
                                        clinical_role: e.target.value as
                                          | 'physician'
                                          | 'physician_assistant'
                                          | 'nurse_practitioner'
                                      }
                                    : it
                                )
                              )
                            }
                          >
                            {CLINICAL_ROLES.map((r) => (
                              <option key={r.value} value={r.value}>{r.label}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="adm-label" htmlFor={`cl-c-${idx}`}>Credentials</label>
                          <input
                            id={`cl-c-${idx}`}
                            className="adm-input"
                            placeholder="PA-C"
                            value={c.credentials}
                            onChange={(e) =>
                              setClinicians((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, credentials: e.target.value } : it))
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className="adm-label" htmlFor={`cl-npi-${idx}`}>NPI</label>
                          <input
                            id={`cl-npi-${idx}`}
                            className="adm-input"
                            inputMode="numeric"
                            maxLength={10}
                            value={c.npi_number}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, '');
                              setClinicians((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, npi_number: digits } : it))
                              );
                            }}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="adm-label" htmlFor={`cl-e-${idx}`}>Email</label>
                        <input
                          id={`cl-e-${idx}`}
                          className="adm-input"
                          type="email"
                          disabled={c.tbd}
                          value={c.tbd ? '' : c.email}
                          onChange={(e) =>
                            setClinicians((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, email: e.target.value } : it))
                            )
                          }
                        />
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={c.tbd}
                          onChange={(e) =>
                            setClinicians((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, tbd: e.target.checked } : it))
                            )
                          }
                        />{' '}
                        Email TBD (set it later)
                      </label>
                      <div>
                        <p style={{ fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.4rem' }}>Offices</p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                          {offices.map((o) => (
                            <label key={o.key} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={c.location_keys.includes(o.key)}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setClinicians((prev) =>
                                    prev.map((it, i) => {
                                      if (i !== idx) return it;
                                      const next = checked
                                        ? Array.from(new Set([...it.location_keys, o.key]))
                                        : it.location_keys.filter((k) => k !== o.key);
                                      return { ...it, location_keys: next };
                                    })
                                  );
                                }}
                              />
                              {o.name}
                            </label>
                          ))}
                        </div>
                      </div>
                    </fieldset>
                  ))}
                  <button
                    type="button"
                    className="adm-btn adm-btn-outline"
                    onClick={() =>
                      setClinicians((prev) => [
                        ...prev,
                        {
                          name: '',
                          clinical_role: 'physician_assistant',
                          credentials: 'PA-C',
                          npi_number: '',
                          email: '',
                          tbd: false,
                          location_keys: offices.map((o) => o.key)
                        }
                      ])
                    }
                  >
                    {AdminIcons.plus} Add clinician
                  </button>
                </div>
              )}

              {step === 3 && (
                <dl className="space-y-3" style={{ fontSize: '0.875rem' }}>
                  <div>
                    <dt style={{ color: 'var(--adm-muted-fg)' }}>Practice</dt>
                    <dd style={{ fontWeight: 500 }}>{prac.name}</dd>
                    <dd>{prac.address}</dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--adm-muted-fg)' }}>Operations portal</dt>
                    <dd>{ops.enabled ? ops.email : 'None — cases go to clinicians directly'}</dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--adm-muted-fg)' }}>Offices</dt>
                    {offices.map((o) => (
                      <dd key={o.key}>{o.name} · {o.address} {o.zip_code}</dd>
                    ))}
                  </div>
                  <div>
                    <dt style={{ color: 'var(--adm-muted-fg)' }}>Clinicians</dt>
                    {clinicians.map((c, idx) => {
                      const locNames = c.location_keys
                        .map((k) => offices.find((o) => o.key === k)?.name)
                        .filter(Boolean)
                        .join(', ');
                      return (
                        <dd key={idx}>
                          {c.name}
                          {c.credentials ? `, ${c.credentials}` : ''} · {c.tbd ? 'email TBD' : c.email} · {locNames}
                        </dd>
                      );
                    })}
                  </div>
                  <p style={{ borderTop: '1px solid var(--adm-border)', paddingTop: '0.75rem', color: 'var(--adm-muted-fg)' }}>
                    New submissions will start paused. No emails are sent.
                  </p>
                </dl>
              )}

              {errMsg && (
                <p role="alert" className="adm-text-destructive" style={{ fontSize: '0.875rem' }}>
                  {errMsg}
                </p>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="adm-btn adm-btn-outline"
                  disabled={step === 0}
                  onClick={() => {
                    setErrMsg('');
                    setStep((s) => s - 1);
                  }}
                >
                  Back
                </button>
                <button type="button" className="adm-btn adm-btn-primary" onClick={handleContinue}>
                  {step < 3 ? 'Continue' : 'Create practice'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface AddClinicianModalProps {
  org: AdminOrganization;
  offices: AdminPracticeLocation[];
  onClose: () => void;
  onAdd: (derm: AdminDermatologist, locationIds: string[]) => void;
  onCopy: (text: string) => void;
}

const AddClinicianModal: React.FC<AddClinicianModalProps> = ({ org, offices, onClose, onAdd, onCopy }) => {
  const sortedOffices = offices.slice().sort((a, b) => a.name.localeCompare(b.name));
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'physician' | 'physician_assistant' | 'nurse_practitioner'>('physician_assistant');
  const [credentials, setCredentials] = useState('');
  const [npi, setNpi] = useState('');
  const [email, setEmail] = useState('');
  const [tbd, setTbd] = useState(false);
  const [selectedLocs, setSelectedLocs] = useState<string[]>(sortedOffices.length === 1 ? [sortedOffices[0].id] : []);
  const [created, setCreated] = useState<{
    name: string;
    email: string | null;
    pending_email: boolean;
    temp_password: string;
  } | null>(null);

  const npiValid = !npi || /^\d{10}$/.test(npi);
  const canAdd =
    fullName.trim().length >= 2 && (tbd || /\S+@\S+\.\S+/.test(email)) && selectedLocs.length > 0 && npiValid;

  const handleSubmit = () => {
    const firstLoc = sortedOffices.find((o) => o.id === selectedLocs[0]);
    const did = 'derm-' + uuid8();
    const tp = genTempPassword();
    onAdd(
      {
        id: did,
        name: fullName.trim(),
        email: tbd ? null : email.trim(),
        pending_email: tbd,
        account_type: 'practice',
        organization_id: org.id,
        clinical_role: role,
        credentials: credentials.trim() || null,
        npi_number: npi || null,
        avatar_url: '',
        license_number: 'Pending Verification',
        phone: firstLoc?.phone || '',
        office_address: firstLoc?.address || org.address || '',
        zip_code: firstLoc?.zip_code || '',
        latitude: firstLoc ? firstLoc.latitude : null,
        longitude: firstLoc ? firstLoc.longitude : null,
        business_hours_start: '09:00',
        business_hours_end: '17:00',
        business_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        insurance_accepted: [],
        approved: true,
        accepting_submissions: false,
        created_at: new Date().toISOString(),
        agreements: []
      },
      selectedLocs
    );
    setCreated({ name: fullName.trim(), email: tbd ? null : email.trim(), pending_email: tbd, temp_password: tp });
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
            <h2 className="adm-modal-title">{created ? 'Healthcare professional added' : 'Add healthcare professional'}</h2>
            <p className="adm-modal-subtitle">
              {created
                ? 'No email was sent. Share these sign-in details yourself.'
                : 'Creates a sign-in for this practice. New submissions stay paused for them until you turn them on. No email is sent.'}
            </p>
          </div>
          <button type="button" className="adm-modal-close" aria-label="Close" onClick={onClose}>
            {AdminIcons.x}
          </button>
        </div>

        <div className="adm-modal-body space-y-4">
          {created ? (
            <div className="space-y-2" style={{ fontSize: '0.875rem' }}>
              <p><span style={{ color: 'var(--adm-muted-fg)' }}>Name:</span> {created.name}</p>
              <p>
                <span style={{ color: 'var(--adm-muted-fg)' }}>Email:</span>{' '}
                {created.pending_email ? 'Email TBD (set it later on the Dermatologists tab)' : created.email}
              </p>
              {!created.pending_email && (
                <p>
                  <span style={{ color: 'var(--adm-muted-fg)' }}>Temporary password:</span>{' '}
                  <code className="font-mono">{created.temp_password}</code>
                </p>
              )}
              <button
                type="button"
                className="adm-btn adm-btn-outline"
                onClick={() => onCopy(`${created.email || 'Email TBD'}\n${created.temp_password}`)}
              >
                Copy sign-in details
              </button>
            </div>
          ) : (
            <>
              <div>
                <label className="adm-label" htmlFor="ac-name">Full name</label>
                <input
                  id="ac-name"
                  className="adm-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="grid-2">
                <div>
                  <label className="adm-label" htmlFor="ac-role">Role</label>
                  <select
                    id="ac-role"
                    className="adm-select"
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as 'physician' | 'physician_assistant' | 'nurse_practitioner')
                    }
                  >
                    <option value="physician_assistant">Physician assistant</option>
                    <option value="physician">Physician</option>
                    <option value="nurse_practitioner">Nurse practitioner</option>
                  </select>
                </div>
                <div>
                  <label className="adm-label" htmlFor="ac-cred">Credentials</label>
                  <input
                    id="ac-cred"
                    className="adm-input"
                    placeholder="e.g., PA-C"
                    value={credentials}
                    onChange={(e) => setCredentials(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="adm-label" htmlFor="ac-npi">NPI (optional)</label>
                <input
                  id="ac-npi"
                  className="adm-input"
                  inputMode="numeric"
                  maxLength={10}
                  value={npi}
                  onChange={(e) => setNpi(e.target.value.replace(/\D/g, ''))}
                />
                {!npiValid && (
                  <p className="adm-text-destructive" style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
                    NPI must be 10 digits.
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <label className="adm-label" htmlFor="ac-email">Email</label>
                <input
                  id="ac-email"
                  className="adm-input"
                  type="email"
                  disabled={tbd}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={tbd} onChange={(e) => setTbd(e.target.checked)} /> Email TBD
                </label>
              </div>
              <div>
                <span className="adm-label">Offices</span>
                <div className="space-y-2">
                  {sortedOffices.length > 0 ? (
                    sortedOffices.map((o) => (
                      <label
                        key={o.id}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedLocs.includes(o.id)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedLocs((p) => Array.from(new Set([...p, o.id])));
                            else setSelectedLocs((p) => p.filter((x) => x !== o.id));
                          }}
                        />
                        {o.name}
                      </label>
                    ))
                  ) : (
                    <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
                      Add an office to this practice first.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="adm-modal-foot">
          {created ? (
            <button type="button" className="adm-btn adm-btn-primary" onClick={onClose}>
              Done
            </button>
          ) : (
            <>
              <button type="button" className="adm-btn adm-btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-primary"
                disabled={!canAdd}
                onClick={handleSubmit}
              >
                Add
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface OpsAccountModalProps {
  existing: AdminOpsAccount | null;
  onClose: () => void;
  onSave: (email: string, name: string) => void;
}

const OpsAccountModal: React.FC<OpsAccountModalProps> = ({ existing, onClose, onSave }) => {
  const [email, setEmail] = useState(existing?.email || '');
  const [name, setName] = useState(existing?.name || '');
  const [errMsg, setErrMsg] = useState('');

  const handleSave = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setErrMsg('Enter a valid email address.');
      return;
    }
    onSave(email.trim(), name.trim());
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
            <h2 className="adm-modal-title">{existing ? 'Edit operations login' : 'Add operations login'}</h2>
            <p className="adm-modal-subtitle">
              {existing
                ? 'Changes take effect right away. No email is sent.'
                : 'Creates a sign-in with a temporary password shown once. No email is sent.'}
            </p>
          </div>
          <button type="button" className="adm-modal-close" aria-label="Close" onClick={onClose}>
            {AdminIcons.x}
          </button>
        </div>

        <div className="adm-modal-body space-y-4">
          <div>
            <label className="adm-label" htmlFor="ops-email">Email</label>
            <input id="ops-email" className="adm-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="adm-label" htmlFor="ops-name">Manager name (optional)</label>
            <input id="ops-name" className="adm-input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          {errMsg && (
            <p role="alert" className="adm-text-destructive" style={{ fontSize: '0.875rem' }}>
              {errMsg}
            </p>
          )}
        </div>

        <div className="adm-modal-foot">
          <button type="button" className="adm-btn adm-btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="adm-btn adm-btn-primary" onClick={handleSave}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
};

interface AdminPracticesTabProps {
  organizations: AdminOrganization[];
  locations: AdminPracticeLocation[];
  dermatologists: AdminDermatologist[];
  opsAccounts: AdminOpsAccount[];
  dermLocationLinks: AdminDermLocationLink[];
  onToggleOrgAccepting: (orgId: string) => void;
  onDeleteOrg: (orgId: string) => void;
  onOnboardPractice: (payload: OnboardPracticePayload) => void;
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
  onAddOpsAccount: (acct: AdminOpsAccount, tempPassword: string) => void;
  onUpdateOpsAccount: (userId: string, email: string, name: string) => void;
  onRemoveOpsAccount: (userId: string) => void;
  onAddClinician: (derm: AdminDermatologist, locationIds: string[]) => void;
  onUpsertLocation: (orgId: string, editingId: string | 'new', draft: { name: string; address: string; zip_code: string; phone: string }) => void;
  onToggleLocationActive: (locId: string) => void;
  onDeleteLocation: (locId: string) => void;
  onToggleLocationPolicy: (locId: string) => void;
  onUpdateLocationDesignated: (locId: string, designated: string | null) => void;
  onSaveOfficeSettings: (
    locId: string,
    patch: {
      customer_service_email: string;
      booking_link_in_person: string;
      booking_link_telehealth: string;
      service_zips: string[];
    }
  ) => void;
  onToggleLocationClinician: (locId: string, dermId: string, checked: boolean) => void;
  onShowTempPassword: (email: string, tempPassword: string) => void;
  onOpenConfirm: (spec: ConfirmDialogSpec) => void;
  showToast: (title: string, description?: string, variant?: 'default' | 'destructive') => void;
  onCopy: (text: string) => void;
}

export const AdminPracticesTab: React.FC<AdminPracticesTabProps> = ({
  organizations,
  locations,
  dermatologists,
  opsAccounts,
  dermLocationLinks,
  onToggleOrgAccepting,
  onDeleteOrg,
  onOnboardPractice,
  onSaveOrgSettings,
  onAddOpsAccount,
  onUpdateOpsAccount,
  onRemoveOpsAccount,
  onAddClinician,
  onUpsertLocation,
  onToggleLocationActive,
  onDeleteLocation,
  onToggleLocationPolicy,
  onUpdateLocationDesignated,
  onSaveOfficeSettings,
  onToggleLocationClinician,
  onShowTempPassword,
  onOpenConfirm,
  showToast,
  onCopy
}) => {
  const [selectedPracticeId, setSelectedPracticeId] = useState<string>('');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [addClinicianOpen, setAddClinicianOpen] = useState(false);
  const [opsModalState, setOpsModalState] = useState<{ open: boolean; existing: AdminOpsAccount | null }>({
    open: false,
    existing: null
  });
  const [locEditingId, setLocEditingId] = useState<string | null>(null);
  const [locDraft, setLocDraft] = useState({ name: '', address: '', zip_code: '', phone: '' });

  const selectedOrg = selectedPracticeId ? organizations.find((o) => o.id === selectedPracticeId) || null : null;

  if (!selectedOrg) {
    const pracRows = organizations
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((o) => ({
        org: o,
        offices: locations.filter((l) => l.organization_id === o.id).map((l) => l.name).sort(),
        clinicianCount: dermatologists.filter((d) => d.organization_id === o.id).length
      }));

    return (
      <>
        <div className="space-y-4">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
            <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
              {pracRows.length} practice{pracRows.length === 1 ? '' : 's'}
            </p>
            <button type="button" className="adm-btn adm-btn-primary" onClick={() => setWizardOpen(true)}>
              Onboard practice
            </button>
          </div>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Offices</th>
                  <th>Clinicians</th>
                  <th>New submissions</th>
                  <th style={{ width: '3rem' }} />
                </tr>
              </thead>
              <tbody>
                {pracRows.map((r) => (
                  <tr key={r.org.id} className="clickable" onClick={() => setSelectedPracticeId(r.org.id)}>
                    <td style={{ fontWeight: 500 }}>{r.org.name}</td>
                    <td>{r.offices.length ? r.offices.join(', ') : '—'}</td>
                    <td className="tabular-nums">{r.clinicianCount}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
                        <AdmSwitch
                          checked={r.org.accepting_submissions}
                          label={`New submissions for ${r.org.name}`}
                          onToggle={() => onToggleOrgAccepting(r.org.id)}
                        />
                        <span style={{ color: r.org.accepting_submissions ? 'var(--adm-fg)' : 'var(--adm-muted-fg)' }}>
                          {r.org.accepting_submissions ? 'Receiving' : 'Paused'}
                        </span>
                      </label>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-icon-lg adm-text-destructive"
                        aria-label={`Delete ${r.org.name}`}
                        onClick={() => onDeleteOrg(r.org.id)}
                      >
                        {AdminIcons.trash}
                      </button>
                    </td>
                  </tr>
                ))}
                {pracRows.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--adm-muted-fg)', padding: '2rem' }}>
                      No practices yet. Use Onboard practice to add one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {wizardOpen && (
          <OnboardPracticeWizardModal
            onClose={() => setWizardOpen(false)}
            onCreated={(payload) => {
              onOnboardPractice(payload);
              setSelectedPracticeId(payload.org.id);
            }}
            onCopy={onCopy}
          />
        )}
      </>
    );
  }

  const opsList = opsAccounts.filter((a) => a.organization_id === selectedOrg.id);
  const locs = locations.filter((l) => l.organization_id === selectedOrg.id).sort((a, b) => a.name.localeCompare(b.name));
  const orgClinicians = dermatologists
    .filter((d) => d.organization_id === selectedOrg.id)
    .sort((a, b) => a.name.localeCompare(b.name));

  const renderLocationForm = () => (
    <div className="space-y-3" style={{ border: '1px solid var(--adm-border)', borderRadius: '8px', padding: '1rem' }}>
      <div className="grid-2">
        <div>
          <label className="adm-label">Location name *</label>
          <input
            className="adm-input"
            value={locDraft.name}
            placeholder="e.g., Downtown Clinic"
            onChange={(e) => setLocDraft((d) => ({ ...d, name: e.target.value }))}
          />
        </div>
        <div>
          <label className="adm-label">Phone</label>
          <input
            className="adm-input"
            value={locDraft.phone}
            placeholder="(555) 555-5555"
            onChange={(e) => setLocDraft((d) => ({ ...d, phone: e.target.value }))}
          />
        </div>
      </div>
      <div className="grid-2-zip">
        <div>
          <label className="adm-label">Address</label>
          <input
            className="adm-input"
            value={locDraft.address}
            placeholder="123 Medical Blvd, City, ST"
            onChange={(e) => setLocDraft((d) => ({ ...d, address: e.target.value }))}
          />
        </div>
        <div>
          <label className="adm-label">ZIP code *</label>
          <input
            className="adm-input"
            maxLength={10}
            value={locDraft.zip_code}
            placeholder="90210"
            onChange={(e) => setLocDraft((d) => ({ ...d, zip_code: e.target.value }))}
          />
        </div>
      </div>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button
          type="button"
          className="adm-btn adm-btn-primary adm-btn-sm"
          onClick={() => {
            if (!locDraft.name.trim() || !/^\d{5}$/.test(locDraft.zip_code.trim())) {
              showToast('Location name and 5-digit ZIP code are required', '', 'destructive');
              return;
            }
            onUpsertLocation(selectedOrg.id, locEditingId === 'new' ? 'new' : (locEditingId as string), {
              name: locDraft.name.trim(),
              phone: locDraft.phone.trim(),
              address: locDraft.address.trim(),
              zip_code: locDraft.zip_code.trim()
            });
            setLocEditingId(null);
          }}
        >
          Save location
        </button>
        <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => setLocEditingId(null)}>
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="space-y-6" style={{ width: '100%' }}>
        <button
          type="button"
          className="adm-btn adm-btn-ghost"
          style={{ marginLeft: '-0.75rem' }}
          onClick={() => {
            setSelectedPracticeId('');
            setLocEditingId(null);
          }}
        >
          {AdminIcons.arrowLeft} Back to practices
        </button>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 600 }}>{selectedOrg.name}</h2>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            borderBottom: '1px solid var(--adm-border)',
            paddingBottom: '1rem'
          }}
        >
          <div>
            <p style={{ fontWeight: 500 }}>New submissions</p>
            <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
              While paused, end users in this practice&apos;s area see the no-coverage message and waitlist. Each
              clinician also needs their own switch on (Dermatologists tab).
            </p>
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer' }}>
            <AdmSwitch
              checked={selectedOrg.accepting_submissions}
              label={`New submissions for ${selectedOrg.name}`}
              onToggle={() => onToggleOrgAccepting(selectedOrg.id)}
            />
            <span style={{ color: selectedOrg.accepting_submissions ? 'var(--adm-fg)' : 'var(--adm-muted-fg)' }}>
              {selectedOrg.accepting_submissions ? 'Receiving' : 'Paused'}
            </span>
          </label>
        </div>

        {/* Operations portal login */}
        <section className="space-y-3" style={{ borderBottom: '1px solid var(--adm-border)', paddingBottom: '1.5rem' }} aria-labelledby="ops-heading">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
            <div>
              <h3 id="ops-heading" style={{ fontWeight: 500, fontSize: '1rem' }}>Operations portal login</h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
                The group sign-in office staff use to manage cases. Nothing is emailed unless you press Send reset email.
              </p>
            </div>
            <button
              type="button"
              className="adm-btn adm-btn-outline"
              onClick={() => setOpsModalState({ open: true, existing: null })}
            >
              Add operations login
            </button>
          </div>
          {opsList.length === 0 && (
            <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
              No operations login. Cases go straight to this practice&apos;s clinicians.
            </p>
          )}
          {opsList.map((p) => (
            <div
              key={p.user_id}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                border: '1px solid var(--adm-border)',
                borderRadius: '6px',
                padding: '0.75rem'
              }}
            >
              <div>
                <p style={{ fontWeight: 500 }} className="break-all">{p.email}</p>
                <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
                  {p.name || 'No name'} · {p.role === 'owner' ? 'Owner' : 'Manager'} ·{' '}
                  {p.last_sign_in_at
                    ? `Last signed in ${new Date(p.last_sign_in_at).toLocaleDateString()}`
                    : 'Never signed in'}
                </p>
                <p style={{ fontSize: '0.875rem', color: p.agreement ? 'var(--adm-success)' : 'var(--adm-muted-fg)' }}>
                  {p.agreement
                    ? `Agreement v${p.agreement.version} accepted ${new Date(p.agreement.accepted_at).toLocaleString()}${
                        p.agreement.ip_address ? ` · IP ${p.agreement.ip_address}` : ''
                      }`
                    : 'Agreement not yet accepted'}
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                <button
                  type="button"
                  className="adm-btn adm-btn-ghost adm-btn-sm"
                  onClick={() => setOpsModalState({ open: true, existing: p })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn-ghost adm-btn-sm"
                  onClick={() => onShowTempPassword(p.email, genTempPassword())}
                >
                  New temporary password
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn-ghost adm-btn-sm"
                  onClick={() =>
                    onOpenConfirm({
                      title: 'Send a password reset email?',
                      description: `A real email with a one-hour reset link goes to ${p.email}.`,
                      confirmLabel: 'Send email',
                      onConfirm: () => showToast('Reset email sent', `Sent to ${p.email}.`)
                    })
                  }
                >
                  Send reset email
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn-ghost adm-btn-sm adm-text-destructive"
                  onClick={() =>
                    onOpenConfirm({
                      title: 'Remove this operations login?',
                      description: `${p.email} will no longer be able to sign in to this practice. Cases and clinicians are not affected.`,
                      confirmLabel: 'Remove',
                      destructive: true,
                      onConfirm: () => onRemoveOpsAccount(p.user_id)
                    })
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </section>

        <OrgOrOfficeSettingsSection
          entity={selectedOrg}
          isOffice={false}
          scopeId={`pr-og-${selectedOrg.id}`}
          onSave={(patch) => onSaveOrgSettings(selectedOrg.id, patch)}
          showToast={showToast}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="adm-btn adm-btn-outline" onClick={() => setAddClinicianOpen(true)}>
            {AdminIcons.userPlus} Add healthcare professional
          </button>
        </div>

        {/* Practice Locations */}
        <div className="adm-card">
          <div className="adm-card-header">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div>
                <h3 className="adm-card-title" style={{ fontSize: '1.125rem' }}>
                  <span style={{ color: 'var(--adm-primary)', display: 'inline-flex' }}>{AdminIcons.pin}</span>
                  Practice Locations
                </h3>
                <p className="adm-card-desc">
                  New cases go to the closest active location. If several licensed healthcare professionals work at a
                  location, they all see the case until one reviews it.
                </p>
              </div>
              {locEditingId === null && (
                <button
                  type="button"
                  className="adm-btn adm-btn-outline adm-btn-sm"
                  onClick={() => {
                    setLocEditingId('new');
                    setLocDraft({ name: '', address: '', zip_code: '', phone: '' });
                  }}
                >
                  {AdminIcons.plus} Add location
                </button>
              )}
            </div>
          </div>

          <div className="adm-card-body space-y-4">
            {locEditingId === 'new' && renderLocationForm()}
            {locs.length === 0 && locEditingId !== 'new' && (
              <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
                No locations yet. Add one so new cases near you can reach your practice.
              </p>
            )}
            {locs.map((loc) => {
              if (locEditingId === loc.id) {
                return <React.Fragment key={loc.id}>{renderLocationForm()}</React.Fragment>;
              }
              const assignedIds = new Set(
                dermLocationLinks.filter((dl) => dl.location_id === loc.id).map((dl) => dl.dermatologist_id)
              );

              return (
                <div
                  key={loc.id}
                  style={{ border: '1px solid var(--adm-border)', borderRadius: '8px', padding: '1rem' }}
                  className="space-y-3"
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div>
                      <p style={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {loc.name}
                        {!loc.active && <span className="adm-badge adm-badge-secondary">Inactive</span>}
                        {loc.active && assignedIds.size === 0 && (
                          <span className="adm-badge adm-badge-destructive">No clinicians</span>
                        )}
                      </p>
                      <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
                        {[loc.address, loc.zip_code].filter(Boolean).join(' · ')}
                      </p>
                      {loc.phone && <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>{loc.phone}</p>}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', color: 'var(--adm-muted-fg)', cursor: 'pointer' }}>
                        <AdmSwitch
                          checked={loc.active}
                          label="Location active"
                          onToggle={() => onToggleLocationActive(loc.id)}
                        />
                        Active
                      </label>
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-icon"
                        aria-label="Edit location"
                        onClick={() => {
                          setLocEditingId(loc.id);
                          setLocDraft({
                            name: loc.name,
                            address: loc.address || '',
                            zip_code: loc.zip_code || '',
                            phone: loc.phone || ''
                          });
                        }}
                      >
                        {AdminIcons.pencil}
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn-ghost adm-btn-icon adm-text-destructive"
                        aria-label="Delete location"
                        onClick={() => onDeleteLocation(loc.id)}
                      >
                        {AdminIcons.trash}
                      </button>
                    </div>
                  </div>

                  <div style={{ borderRadius: '6px', background: 'rgba(241,245,249,0.55)', padding: '0.75rem' }} className="space-y-2">
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
                      <div>
                        <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>Visit must be with the reviewer</p>
                        <p style={{ fontSize: '0.75rem', color: 'var(--adm-muted-fg)' }}>
                          Off (default): the end user can book with a different licensed healthcare professional.
                        </p>
                      </div>
                      <AdmSwitch
                        checked={loc.appointment_clinician_policy === 'same_reviewer_only'}
                        label="Visit must be with the reviewer"
                        onToggle={() => onToggleLocationPolicy(loc.id)}
                      />
                    </div>
                    <div>
                      <label className="adm-label" style={{ fontSize: '0.75rem' }}>
                        Book appointments with (optional)
                      </label>
                      <input
                        className="adm-input"
                        style={{ height: '36px' }}
                        defaultValue={loc.designated_appointment_clinicians || ''}
                        placeholder="e.g., Dr. Lee, Dr. Patel"
                        onBlur={(e) => {
                          const v = e.target.value.trim() || null;
                          if (v !== (loc.designated_appointment_clinicians || null)) {
                            onUpdateLocationDesignated(loc.id, v);
                          }
                        }}
                      />
                    </div>
                  </div>

                  <OrgOrOfficeSettingsSection
                    entity={loc}
                    isOffice
                    scopeId={`loc-og-${loc.id}`}
                    onSave={(patch) => onSaveOfficeSettings(loc.id, patch)}
                    showToast={showToast}
                  />

                  {orgClinicians.length > 0 && (
                    <div className="space-y-2">
                      <p style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--adm-muted-fg)' }}>
                        Licensed healthcare professionals at this location
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
                        {orgClinicians.map((c) => (
                          <label
                            key={c.id}
                            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.875rem', cursor: 'pointer' }}
                          >
                            <input
                              type="checkbox"
                              style={{ accentColor: 'var(--adm-primary)' }}
                              checked={assignedIds.has(c.id)}
                              onChange={(e) => onToggleLocationClinician(loc.id, c.id, e.target.checked)}
                            />
                            {c.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {addClinicianOpen && (
        <AddClinicianModal
          org={selectedOrg}
          offices={locs}
          onClose={() => setAddClinicianOpen(false)}
          onAdd={onAddClinician}
          onCopy={onCopy}
        />
      )}

      {opsModalState.open && (
        <OpsAccountModal
          existing={opsModalState.existing}
          onClose={() => setOpsModalState({ open: false, existing: null })}
          onSave={(email, name) => {
            if (opsModalState.existing) {
              onUpdateOpsAccount(opsModalState.existing.user_id, email, name);
            } else {
              const tp = genTempPassword();
              onAddOpsAccount(
                {
                  user_id: 'ops-' + uuid8(),
                  organization_id: selectedOrg.id,
                  email,
                  name,
                  role: 'manager',
                  last_sign_in_at: null,
                  agreement: null
                },
                tp
              );
            }
            setOpsModalState({ open: false, existing: null });
          }}
        />
      )}
    </>
  );
};
