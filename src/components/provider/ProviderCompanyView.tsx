import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { PracticeMaterialLink, ProviderLocationItem } from './ProviderProfileTab';

interface CompanyOrg {
  id: string;
  name: string;
  address: string;
  joinCode: string;
  allowedDomain: string;
  resultContactMode: string;
  resultContactCustom: string;
  customerServiceEmail: string;
  bookingLinkInPerson: string;
  bookingLinkTelehealth: string;
  serviceZips: string[];
  materialsLinks: PracticeMaterialLink[];
  createdAt: string;
}

interface CompanyTeamMember {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  clinicalRole: string;
  credentials: string;
  npiNumber: string;
  avatarUrl: string;
  licenseNumber: string;
  phone: string;
  officeAddress: string;
  zipCode: string;
  acceptingSubmissions: boolean;
  createdAt: string;
  stats: { assigned: number; pending: number; reviewed: number; retake: number };
}

interface CompanySubmissionRow {
  id: string;
  trackingId: string;
  status: string;
  assessment: string | null;
  triageCategory: string | null;
  assignedDermId: string | null;
  assignedDermName: string;
  assignedLocationId: string | null;
  assignedLocationName: string;
  zipPrefix: string | null;
  isRetake: boolean;
  contactStatus: string;
  createdAt: string;
  reviewedAt: string | null;
  elapsedLabel: string;
  isOverdue: boolean;
}

interface CompanyAnalytics {
  totalSubmissions: number;
  pending: number;
  awaitingRetake: number;
  reviewed: number;
  overdue: number;
  byClinician: Array<{
    id: string;
    name: string;
    assigned: number;
    pending: number;
    reviewed: number;
    retake: number;
  }>;
}

interface ProviderCompanyViewProps {
  accessToken: string | null;
  onSelectCaseInReviewer?: (trackingId: string) => void;
  onDataChanged?: () => void;
}

type CompanyTab = 'submissions' | 'analytics' | 'per-derm' | 'team';

function formatShort(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export const ProviderCompanyView: React.FC<ProviderCompanyViewProps> = ({
  accessToken,
  onSelectCaseInReviewer,
  onDataChanged
}) => {
  const [tab, setTab] = useState<CompanyTab>('submissions');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [currentDermId, setCurrentDermId] = useState('');
  const [org, setOrg] = useState<CompanyOrg | null>(null);
  const [team, setTeam] = useState<CompanyTeamMember[]>([]);
  const [locations, setLocations] = useState<ProviderLocationItem[]>([]);
  const [submissions, setSubmissions] = useState<CompanySubmissionRow[]>([]);
  const [analytics, setAnalytics] = useState<CompanyAnalytics | null>(null);

  // Filters & Reassign state
  const [searchReq, setSearchReq] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reassignRow, setReassignRow] = useState<string | null>(null);
  const [reassignDermId, setReassignDermId] = useState<string>('');

  // Team & Org editors
  const [copiedCode, setCopiedCode] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState('physician');
  const [newCreds, setNewCreds] = useState('');
  const [newLicense, setNewLicense] = useState('');

  const loadCompany = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/provider/company', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Could not load company portal.' });
      } else {
        setCurrentDermId(String(data.currentDermId || ''));
        setOrg(data.organization as CompanyOrg);
        setTeam((data.team as CompanyTeamMember[]) || []);
        setLocations((data.locations as ProviderLocationItem[]) || []);
        setSubmissions((data.submissions as CompanySubmissionRow[]) || []);
        setAnalytics(data.analytics as CompanyAnalytics);
      }
    } catch {
      setFeedback({ tone: 'err', text: 'Network error loading practice management portal.' });
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadCompany();
  }, [loadCompany]);

  const runCompanyAction = async (payload: Record<string, unknown>, successText: string) => {
    if (!accessToken) return;
    setBusy(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/provider/company', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setFeedback({ tone: 'err', text: data.error || 'Action failed.' });
      } else {
        setOrg(data.organization as CompanyOrg);
        setTeam((data.team as CompanyTeamMember[]) || []);
        setLocations((data.locations as ProviderLocationItem[]) || []);
        setSubmissions((data.submissions as CompanySubmissionRow[]) || []);
        setAnalytics(data.analytics as CompanyAnalytics);
        setFeedback({ tone: 'ok', text: successText });
        onDataChanged?.();
      }
    } catch {
      setFeedback({ tone: 'err', text: 'Network error communicating with server.' });
    } finally {
      setBusy(false);
    }
  };

  const filteredSubs = useMemo(() => {
    const q = searchReq.trim().toLowerCase();
    return submissions.filter((s) => {
      if (q && !s.trackingId.toLowerCase().includes(q) && !s.assignedDermName.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter === 'pending') return s.status === 'pending' || s.status === 'in_review';
      if (statusFilter === 'do_over') return s.status === 'do_over';
      if (statusFilter === 'reviewed') return s.status === 'reviewed';
      if (statusFilter === 'overdue') return s.isOverdue;
      return true;
    });
  }, [submissions, searchReq, statusFilter]);

  if (loading || !org || !analytics) {
    return (
      <div className="adm-card" style={{ padding: '2.25rem 1.5rem' }} role="status" aria-live="polite">
        <div className="adm-loading-state">
          <span className="adm-spinner adm-spinner-lg" aria-hidden="true" />
          <div style={{ color: '#003858', fontWeight: 700, fontSize: '0.92rem' }}>
            Loading practice workspace, analytics, and team directory...
          </div>
        </div>
      </div>
    );
  }

  // Donut chart percentages
  const totalStatus = Math.max(1, analytics.pending + analytics.awaitingRetake + analytics.reviewed);
  const pendingPct = (analytics.pending / totalStatus) * 100;
  const retakePct = (analytics.awaitingRetake / totalStatus) * 100;
  const reviewedPct = (analytics.reviewed / totalStatus) * 100;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Practice Header Banner */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.45rem', color: '#003858', margin: 0 }}>{org.name}</h1>
          <div style={{ fontSize: '0.82rem', color: '#64748B', marginTop: '0.15rem' }}>
            Practice &amp; Team Management · Member since {formatShort(org.createdAt)}
          </div>
        </div>
        <button type="button" className="adm-btn adm-btn-outline" onClick={() => void loadCompany()}>
          ↻ Refresh Practice Data
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          style={{
            padding: '0.8rem 1rem',
            borderRadius: '10px',
            fontSize: '0.85rem',
            fontWeight: 600,
            background: feedback.tone === 'ok' ? '#ECFDF5' : '#FEF2F2',
            border: feedback.tone === 'ok' ? '1px solid #A7F3D0' : '1px solid #FECACA',
            color: feedback.tone === 'ok' ? '#065F46' : '#B91C1C'
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* 2 High-Level Company KPI Cards */}
      <div className="adm-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', marginBottom: 0 }}>
        <div className="adm-card">
          <div className="adm-kpi-label">Total Practice Submissions</div>
          <div className="adm-kpi-value" style={{ paddingBottom: '0.25rem' }}>{analytics.totalSubmissions}</div>
          <div style={{ fontSize: '0.78rem', color: '#64748B', padding: '0 1.25rem 1rem' }}>
            {analytics.pending} pending · {analytics.awaitingRetake} awaiting retake · {analytics.reviewed} reviewed
            {analytics.overdue > 0 ? ` · ${analytics.overdue} overdue` : ''}
          </div>
        </div>
        <div className="adm-card">
          <div className="adm-kpi-label">Licensed Healthcare Professionals</div>
          <div className="adm-kpi-value" style={{ paddingBottom: '0.25rem' }}>{team.length}</div>
          <div style={{ fontSize: '0.78rem', color: '#64748B', padding: '0 1.25rem 1rem' }}>
            Active team members across {locations.length} practice location{locations.length === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {/* 4 Company Tabs */}
      <div className="adm-tabs-list" style={{ marginBottom: 0 }}>
        {(
          [
            ['submissions', `Submissions (${submissions.length})`],
            ['analytics', 'Analytics'],
            ['per-derm', `Per-Derm (${team.length})`],
            ['team', 'Team & Practice Settings']
          ] as Array<[CompanyTab, string]>
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            className={`adm-tab-btn ${tab === k ? 'active' : ''}`}
            onClick={() => setTab(k)}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* TAB 1: SUBMISSIONS & REASSIGN */}
      {tab === 'submissions' && (
        <div className="adm-card" style={{ padding: '1.25rem 1.4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.05rem', color: '#003858', margin: 0 }}>Practice Submission Queue</h2>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <input
                className="form-input"
                style={{ width: '210px', padding: '0.45rem 0.75rem', fontSize: '0.84rem' }}
                placeholder="Search Request ID or doctor..."
                value={searchReq}
                onChange={(e) => setSearchReq(e.target.value)}
              />
              <select
                className="form-input"
                style={{ width: '170px', padding: '0.45rem 0.75rem', fontSize: '0.84rem' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="do_over">Awaiting Re-upload</option>
                <option value="reviewed">Reviewed</option>
                <option value="overdue">Overdue SLA</option>
              </select>
            </div>
          </div>

          {filteredSubs.length === 0 ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B', fontSize: '0.88rem' }}>
              No submissions match the selected filters.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {filteredSubs.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    padding: '0.9rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    background: '#FAFCFE'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontFamily: 'monospace', color: '#003858', fontSize: '0.95rem' }}>
                        #{s.trackingId}
                      </strong>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.14rem 0.55rem',
                          borderRadius: '999px',
                          background: s.status === 'reviewed' ? '#ECFDF5' : s.status === 'do_over' ? '#FFFBEB' : '#EFF6FF',
                          color: s.status === 'reviewed' ? '#047857' : s.status === 'do_over' ? '#B45309' : '#1D4ED8'
                        }}
                      >
                        {s.status === 'reviewed' ? 'Reviewed' : s.status === 'do_over' ? 'Awaiting Re-upload' : 'Pending'}
                      </span>
                      {s.isOverdue && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.14rem 0.55rem', borderRadius: '999px', background: '#FEF2F2', color: '#DC2626' }}>
                          ⚠ Overdue ({s.elapsedLabel})
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '0.2rem' }}>
                      Submitted {formatShort(s.createdAt)} · Office: <strong>{s.assignedLocationName}</strong> · Assigned: <strong>{s.assignedDermName}</strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {reassignRow === s.trackingId ? (
                      <>
                        <select
                          className="form-input"
                          style={{ width: 'auto', padding: '0.35rem 0.6rem', fontSize: '0.8rem' }}
                          value={reassignDermId}
                          onChange={(e) => setReassignDermId(e.target.value)}
                        >
                          <option value="">Unassigned Pool</option>
                          {team.map((tm) => (
                            <option key={tm.id} value={tm.id}>{tm.name}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busy}
                          className="adm-btn adm-btn-primary"
                          onClick={async () => {
                            await runCompanyAction(
                              { action: 'reassign_case', trackingId: s.trackingId, assignedDermId: reassignDermId || null },
                              `Case #${s.trackingId} reassigned successfully.`
                            );
                            setReassignRow(null);
                          }}
                        >
                          Confirm
                        </button>
                        <button type="button" className="adm-btn adm-btn-ghost" onClick={() => setReassignRow(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        {onSelectCaseInReviewer && (
                          <button
                            type="button"
                            className="adm-btn adm-btn-outline"
                            onClick={() => onSelectCaseInReviewer(s.trackingId)}
                          >
                            Open Case
                          </button>
                        )}
                        <button
                          type="button"
                          className="adm-btn adm-btn-outline"
                          onClick={() => {
                            setReassignRow(s.trackingId);
                            setReassignDermId(s.assignedDermId || '');
                          }}
                        >
                          Reassign
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ANALYTICS (Pure SVG Bar + Donut Charts) */}
      {tab === 'analytics' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
          {/* Submissions per Team Member Bar Chart */}
          <div className="adm-card" style={{ padding: '1.35rem 1.45rem' }}>
            <h3 style={{ fontSize: '1rem', color: '#003858', margin: '0 0 0.9rem' }}>
              Submissions per Team Member
            </h3>
            {analytics.byClinician.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: '#64748B' }}>No clinicians yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {analytics.byClinician.map((c) => {
                  const maxCount = Math.max(1, ...analytics.byClinician.map((x) => x.assigned));
                  const pct = Math.round((c.assigned / maxCount) * 100);
                  return (
                    <div key={c.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '0.25rem' }}>
                        <strong style={{ color: '#0F172A' }}>{c.name}</strong>
                        <span style={{ color: '#64748B' }}>{c.assigned} assigned ({c.reviewed} reviewed)</span>
                      </div>
                      <div style={{ height: '12px', background: '#F1F5F9', borderRadius: '999px', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${Math.max(c.assigned > 0 ? 6 : 0, pct)}%`,
                            height: '100%',
                            background: 'linear-gradient(90deg, #008779, #0086E6)',
                            borderRadius: '999px'
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Submission Status Donut Chart */}
          <div className="adm-card" style={{ padding: '1.35rem 1.45rem' }}>
            <h3 style={{ fontSize: '1rem', color: '#003858', margin: '0 0 0.9rem' }}>
              Submission Status Distribution
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
              <svg width="140" height="140" viewBox="0 0 42 42" aria-label="Submission Status Chart">
                <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#E2E8F0" strokeWidth="6" />
                {analytics.pending > 0 && (
                  <circle
                    cx="21" cy="21" r="15.915" fill="transparent" stroke="#0284C7" strokeWidth="6"
                    strokeDasharray={`${pendingPct} ${100 - pendingPct}`}
                    strokeDashoffset="25"
                  />
                )}
                {analytics.awaitingRetake > 0 && (
                  <circle
                    cx="21" cy="21" r="15.915" fill="transparent" stroke="#D97706" strokeWidth="6"
                    strokeDasharray={`${retakePct} ${100 - retakePct}`}
                    strokeDashoffset={String(25 - pendingPct)}
                  />
                )}
                {analytics.reviewed > 0 && (
                  <circle
                    cx="21" cy="21" r="15.915" fill="transparent" stroke="#10B981" strokeWidth="6"
                    strokeDasharray={`${reviewedPct} ${100 - reviewedPct}`}
                    strokeDashoffset={String(25 - pendingPct - retakePct)}
                  />
                )}
                <text x="21" y="22.5" textAnchor="middle" fontSize="7" fontWeight="800" fill="#003858">
                  {analytics.totalSubmissions}
                </text>
              </svg>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.84rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#0284C7', display: 'inline-block' }} />
                  <span>Pending: <strong>{analytics.pending}</strong></span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#D97706', display: 'inline-block' }} />
                  <span>Awaiting Re-upload: <strong>{analytics.awaitingRetake}</strong></span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10B981', display: 'inline-block' }} />
                  <span>Reviewed: <strong>{analytics.reviewed}</strong></span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#DC2626', display: 'inline-block' }} />
                  <span>Overdue SLA: <strong>{analytics.overdue}</strong></span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PER-DERM PERFORMANCE TABLE */}
      {tab === 'per-derm' && (
        <div className="adm-card" style={{ padding: '1.35rem 1.45rem' }}>
          <h3 style={{ fontSize: '1.05rem', color: '#003858', margin: '0 0 0.85rem' }}>
            Performance by Team Member
          </h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: '0.76rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Clinician Name</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Assigned</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Pending</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Awaiting Retake</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Reviewed</th>
                  <th style={{ padding: '0.6rem 0.5rem' }}>Completion</th>
                </tr>
              </thead>
              <tbody>
                {analytics.byClinician.map((row) => {
                  const pct = row.assigned > 0 ? Math.round((row.reviewed / row.assigned) * 100) : 0;
                  return (
                    <tr key={row.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '0.7rem 0.5rem', fontWeight: 700, color: '#003858' }}>{row.name}</td>
                      <td style={{ padding: '0.7rem 0.5rem' }}>{row.assigned}</td>
                      <td style={{ padding: '0.7rem 0.5rem', color: '#D97706', fontWeight: 600 }}>{row.pending}</td>
                      <td style={{ padding: '0.7rem 0.5rem' }}>{row.retake}</td>
                      <td style={{ padding: '0.7rem 0.5rem', color: '#047857', fontWeight: 700 }}>{row.reviewed}</td>
                      <td style={{ padding: '0.7rem 0.5rem' }}>{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: TEAM, JOIN CODE, ALLOWED DOMAIN, RESULT CONTACT & CLINICIANS */}
      {tab === 'team' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Practice Identity + Join Code + Domain + Result Contact */}
          <div className="adm-card" style={{ padding: '1.35rem 1.45rem' }}>
            <h3 style={{ fontSize: '1.05rem', color: '#003858', margin: '0 0 0.85rem' }}>
              Practice Settings &amp; Onboarding Controls
            </h3>

            <div className="form-grid-2" style={{ gap: '0.85rem' }}>
              <div className="form-group">
                <label className="form-label">Practice Name</label>
                <input className="form-input" value={org.name} onChange={(e) => setOrg({ ...org, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Practice Address</label>
                <input className="form-input" value={org.address} onChange={(e) => setOrg({ ...org, address: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Allowed Email Domain (optional)</label>
                <input
                  className="form-input"
                  placeholder="e.g. clinicname.org (blank = join code only)"
                  value={org.allowedDomain}
                  onChange={(e) => setOrg({ ...org, allowedDomain: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Practice Contact for Results (&ldquo;Questions about this result?&rdquo;)</label>
                <select
                  className="form-input"
                  value={org.resultContactMode}
                  onChange={(e) => setOrg({ ...org, resultContactMode: e.target.value })}
                >
                  <option value="reviewer_phone">Reviewing professional&apos;s phone</option>
                  <option value="practice_email">Practice customer-service email</option>
                  <option value="office_phone">Assigned office phone</option>
                  <option value="custom">Custom contact note / phone</option>
                </select>
              </div>
            </div>

            {org.resultContactMode === 'custom' && (
              <div className="form-group">
                <label className="form-label">Custom Contact Details</label>
                <input
                  className="form-input"
                  placeholder="e.g. Call Intake Desk at (555) 222-3333"
                  value={org.resultContactCustom}
                  onChange={(e) => setOrg({ ...org, resultContactCustom: e.target.value })}
                />
              </div>
            )}

            {/* Shaded Company Join Code Row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.75rem 1rem', marginBottom: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B' }}>
                  Company Join Code
                </div>
                <div style={{ fontFamily: 'monospace', fontSize: '1.05rem', fontWeight: 800, color: '#003858' }}>
                  {org.joinCode || 'not generated'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="adm-btn adm-btn-outline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(org.joinCode || '');
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                >
                  {copiedCode ? '✓ Copied' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="adm-btn adm-btn-ghost"
                  onClick={() =>
                    void runCompanyAction(
                      { action: 'update_org', regenerateJoinCode: true },
                      'Generated a new Company Join Code.'
                    )
                  }
                >
                  Regenerate
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              className="btn-primary"
              onClick={() =>
                void runCompanyAction(
                  {
                    action: 'update_org',
                    name: org.name,
                    address: org.address,
                    allowedDomain: org.allowedDomain,
                    resultContactMode: org.resultContactMode,
                    resultContactCustom: org.resultContactCustom
                  },
                  'Practice settings saved.'
                )
              }
            >
              {busy ? 'Saving...' : 'Save Practice Settings'}
            </button>
          </div>

          {/* Licensed Healthcare Professionals Directory */}
          <div className="adm-card" style={{ padding: '1.35rem 1.45rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.9rem' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', color: '#003858', margin: 0 }}>
                  Licensed Healthcare Professionals ({team.length})
                </h3>
              </div>
              <button type="button" className="btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.84rem' }} onClick={() => setShowAddMember((v) => !v)}>
                + Add Licensed Healthcare Professional
              </button>
            </div>

            {showAddMember && (
              <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '1rem', marginBottom: '1rem' }}>
                <div className="form-grid-2" style={{ gap: '0.7rem' }}>
                  <input className="form-input" placeholder="Full Name (e.g. Dr. Jane Patel)" value={newName} onChange={(e) => setNewName(e.target.value)} />
                  <input className="form-input" type="email" placeholder="Work Email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                  <select className="form-input" value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                    <option value="physician">Dermatologist / Physician</option>
                    <option value="physician_assistant">Physician Assistant</option>
                    <option value="nurse_practitioner">Nurse Practitioner</option>
                  </select>
                  <input className="form-input" placeholder="Credentials (e.g. MD, FAAD)" value={newCreds} onChange={(e) => setNewCreds(e.target.value)} />
                  <input className="form-input" placeholder="License Number" value={newLicense} onChange={(e) => setNewLicense(e.target.value)} />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                  <button
                    type="button"
                    disabled={busy || !newName.trim()}
                    className="btn-primary"
                    style={{ padding: '0.45rem 0.95rem', fontSize: '0.84rem' }}
                    onClick={async () => {
                      await runCompanyAction(
                        {
                          action: 'add_clinician',
                          name: newName.trim(),
                          email: newEmail.trim(),
                          clinicalRole: newRole,
                          credentials: newCreds.trim(),
                          licenseNumber: newLicense.trim()
                        },
                        `Added ${newName.trim()} to your practice team.`
                      );
                      setNewName('');
                      setNewEmail('');
                      setNewCreds('');
                      setNewLicense('');
                      setShowAddMember(false);
                    }}
                  >
                    Save Clinician
                  </button>
                  <button type="button" className="adm-btn adm-btn-outline" onClick={() => setShowAddMember(false)}>Cancel</button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {team.map((member) => (
                <div key={member.id} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.95rem 1.05rem', background: '#FAFCFE' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <strong style={{ color: '#003858', fontSize: '0.96rem' }}>
                        {member.name} {member.credentials ? `, ${member.credentials}` : ''}
                      </strong>
                      <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                        {member.email || 'No email'} · License: {member.licenseNumber || '—'} · NPI: {member.npiNumber || '—'} · Joined {formatShort(member.createdAt)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.18rem 0.6rem', borderRadius: '999px', background: '#F0FDFA', color: '#0F766E', border: '1px solid #99F6E4' }}>
                        {member.acceptingSubmissions ? 'Active' : 'Paused'}
                      </span>
                      {member.id !== currentDermId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runCompanyAction(
                              { action: 'remove_clinician', clinicianId: member.id },
                              `Removed ${member.name} from team.`
                            )
                          }
                          style={{ background: 'none', border: 'none', color: '#DC2626', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
