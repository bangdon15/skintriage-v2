import React from 'react';
import { AdminDermatologist, AdminOrganization } from './adminData';
import { AdminIcons } from './AdminShared';

interface AdminApplicationsTabProps {
  organizations: AdminOrganization[];
  dermatologists: AdminDermatologist[];
  onApproveOrg: (orgId: string) => void;
  onApproveApp: (dermId: string) => void;
  onRejectApp: (dermId: string) => void;
  onOpenDerm: (dermId: string) => void;
  onRefresh: () => void;
}

export const AdminApplicationsTab: React.FC<AdminApplicationsTabProps> = ({
  organizations,
  dermatologists,
  onApproveOrg,
  onApproveApp,
  onRejectApp,
  onOpenDerm,
  onRefresh
}) => {
  const orgById = new Map<string, AdminOrganization>();
  organizations.forEach((o) => orgById.set(o.id, o));

  const orgsWithDerms = new Set(dermatologists.map((d) => d.organization_id).filter(Boolean) as string[]);
  const waitingPractices = organizations.filter((o) => !orgsWithDerms.has(o.id) && !o.approved);
  const pendingApps = dermatologists
    .filter((d) => !d.approved)
    .slice()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <>
      {waitingPractices.length > 0 && (
        <div className="adm-card" style={{ marginBottom: '1rem' }}>
          <div className="adm-card-header">
            <h2 className="adm-card-title" style={{ fontSize: '1.125rem' }}>
              Practices waiting for a reviewing professional
            </h2>
            <p className="adm-card-desc">
              These practices signed up with a manager who doesn&apos;t review cases. Approve a practice to let its
              manager sign in. They&apos;ll get an email with a button to log in.
            </p>
          </div>
          <div className="adm-card-body space-y-2">
            {waitingPractices.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  border: '1px solid var(--adm-border)',
                  borderRadius: '6px',
                  padding: '0.75rem',
                  fontSize: '0.875rem',
                  gap: '0.75rem',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--adm-muted-fg)', display: 'inline-flex' }}>{AdminIcons.building}</span>
                  <span style={{ fontWeight: 500 }}>{p.name}</span>
                  <span style={{ color: 'var(--adm-muted-fg)' }}>{p.address}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--adm-muted-fg)' }}>
                    {new Date(p.created_at).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    className="adm-btn adm-btn-primary adm-btn-sm"
                    onClick={() => onApproveOrg(p.id)}
                  >
                    {AdminIcons.check} Approve
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {pendingApps.length === 0 ? (
        <div className="adm-card" style={{ textAlign: 'center' }}>
          <div className="adm-card-body-pt" style={{ padding: '2rem 1.5rem' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '9999px',
                background: 'var(--adm-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.5rem',
                color: 'var(--adm-muted-fg)'
              }}
            >
              {AdminIcons.userPlus}
            </div>
            <h2 className="adm-card-title" style={{ justifyContent: 'center', fontSize: '1.125rem' }}>
              No pending applications
            </h2>
            <p className="adm-card-desc">New healthcare professional sign-ups will appear here for review.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 600 }}>New Applications</h2>
              <p style={{ fontSize: '0.875rem', color: 'var(--adm-muted-fg)' }}>
                {pendingApps.length} {pendingApps.length === 1 ? 'provider is' : 'providers are'} waiting for your review.
              </p>
            </div>
            <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={onRefresh}>
              Refresh
            </button>
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Organization</th>
                  <th>License</th>
                  <th>Contact</th>
                  <th>Location</th>
                  <th>Submitted</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingApps.map((w) => {
                  const org = w.organization_id ? orgById.get(w.organization_id) : undefined;
                  return (
                    <tr key={w.id} className="clickable" onClick={() => onOpenDerm(w.id)}>
                      <td style={{ fontWeight: 500 }}>{w.name}</td>
                      <td>
                        <span className="adm-badge adm-badge-outline" style={{ textTransform: 'capitalize' }}>
                          {w.account_type}
                        </span>
                      </td>
                      <td>
                        {org ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            {AdminIcons.building} {org.name}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {w.license_number ? (
                          <span className="font-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            {AdminIcons.shieldCheck} {w.license_number}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {w.phone ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            {AdminIcons.phone} {w.phone}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="truncate" style={{ maxWidth: '12rem' }}>
                        {w.office_address || w.zip_code ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            {AdminIcons.pin} <span className="truncate">{w.office_address || w.zip_code}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ color: 'var(--adm-muted-fg)' }}>
                        {w.created_at ? new Date(w.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                          <button
                            type="button"
                            className="adm-btn adm-btn-outline adm-btn-sm adm-text-destructive"
                            onClick={() => onRejectApp(w.id)}
                          >
                            {AdminIcons.x} Reject
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-primary adm-btn-sm"
                            onClick={() => onApproveApp(w.id)}
                          >
                            {AdminIcons.check} Approve
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
};
