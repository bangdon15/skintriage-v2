import React, { useState } from 'react';
import { AdminWaitlistLead } from './adminData';
import { AdminIcons } from './AdminShared';

interface AdminEmailListTabProps {
  leads: AdminWaitlistLead[];
}

export const AdminEmailListTab: React.FC<AdminEmailListTabProps> = ({ leads }) => {
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();

  const filtered = q
    ? leads.filter((l) => [l.email, l.zip_code, l.city, l.state].some((v) => v && v.toLowerCase().includes(q)))
    : leads;

  const handleExportCsv = () => {
    const qCell = (g: string) => `"${(g || '').replace(/"/g, '""')}"`;
    const csv = [
      'email,zip,city,state,joined',
      ...filtered.map((l) => [l.email, l.zip_code, l.city, l.state, l.created_at].map(qCell).join(','))
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'skin-triage-email-list.csv';
    a.click();
  };

  return (
    <div className="space-y-4">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
        <input
          type="text"
          className="adm-input"
          style={{ maxWidth: '20rem' }}
          placeholder="Search email, ZIP, city, state..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="button" className="adm-btn adm-btn-outline" onClick={handleExportCsv}>
          {AdminIcons.download} Export CSV
        </button>
      </div>

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>ZIP</th>
              <th>Location</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((l) => (
              <tr key={l.id}>
                <td style={{ fontWeight: 500 }}>
                  {l.email || <span style={{ color: 'var(--adm-muted-fg)' }}>Unavailable from secure storage</span>}
                </td>
                <td className="tabular-nums">{l.zip_code}</td>
                <td>{[l.city, l.state].filter(Boolean).join(', ') || '—'}</td>
                <td className="tabular-nums">{new Date(l.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', color: 'var(--adm-muted-fg)', padding: '2rem' }}>
                  {leads.length ? 'No matches for that search.' : 'No one has joined the waitlist yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
