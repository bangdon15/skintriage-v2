import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PortalSubmissionItem, useAuth } from '../context/AuthContext';

const InlineSpinner: React.FC<{ size?: number; color?: string }> = ({
  size = 15,
  color = 'currentColor'
}) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{ flexShrink: 0, display: 'inline-block' }}
  >
    <circle cx="12" cy="12" r="9.5" stroke={color} strokeOpacity="0.28" strokeWidth="3" />
    <path
      d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5"
      stroke={color}
      strokeWidth="3"
      strokeLinecap="round"
    >
      <animateTransform
        attributeName="transform"
        type="rotate"
        from="0 12 12"
        to="360 12 12"
        dur="0.75s"
        repeatCount="indefinite"
      />
    </path>
  </svg>
);

interface TrackingRecord {
  id: string;
  status: string;
  date?: string;
  reviewer: string;
  triageCategory: string;
  notes: string;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function computeFollowupStatus(item: PortalSubmissionItem): {
  targetDate: string;
  daysUntil: number | null;
  dueNow: boolean;
  monthsLabel: string;
} | null {
  if (item.assessment !== 'not_suspicious') return null;
  const months = item.followupMonths || 3;
  const dueDate = item.followupDueAt
    ? new Date(item.followupDueAt)
    : (() => {
        const base = new Date(item.reviewedAt || item.createdAt || Date.now());
        base.setMonth(base.getMonth() + months);
        return base;
      })();
  if (Number.isNaN(dueDate.getTime())) return null;
  const diffDays = Math.ceil((dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return {
    targetDate: formatShortDate(dueDate.toISOString()),
    daysUntil: diffDays,
    dueNow: diffDays <= 0,
    monthsLabel: item.followupMonths ? `${item.followupMonths} months` : '3–6 months'
  };
}

function decisionHumanLabel(decision?: string | null): string {
  if (decision === 'booked_provider') return 'Booking appointment with assigned Skin Triage provider';
  if (decision === 'own_provider') return 'Taking assessment to my own healthcare provider';
  if (decision === 'followup_scheduled') return 'Continuing in Skin Triage 3–6 month follow-up plan';
  if (decision === 'viewed_resources') return 'Reviewing local support locations on About page';
  return '';
}

export const MyScreeningsPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    role,
    mustChangePassword,
    creditsRemaining,
    submissions,
    profilePii,
    openLoginModal,
    signOut,
    refreshPortal,
    completeFirstTimePassword,
    updateProfilePii,
    recordSubmissionAction
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'assessments' | 'profile' | 'lookup'>('assessments');
  const [selectedId, setSelectedId] = useState<string>('');
  const [reqInput, setReqInput] = useState('');
  const [record, setRecord] = useState<TrackingRecord | null>(null);
  const [lookupError, setLookupError] = useState('');

  // Forced first-time password change modal state
  const [setupParamActive, setSetupParamActive] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdError, setPwdError] = useState('');

  // Consumer decision / legal proof state
  const [ownProviderNote, setOwnProviderNote] = useState('');
  const [showOwnProviderBox, setShowOwnProviderBox] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState('');
  const viewedTrackedRef = useRef<Set<string>>(new Set());

  // Encrypted TrueVault Profile editor state
  const [pfFirstName, setPfFirstName] = useState('');
  const [pfLastName, setPfLastName] = useState('');
  const [pfDob, setPfDob] = useState('');
  const [pfPhone, setPfPhone] = useState('');
  const [pfZip, setPfZip] = useState('');
  const [pfSaving, setPfSaving] = useState(false);
  const [pfFeedback, setPfFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // Account Information inline Change Password state
  const [showAcctPwdForm, setShowAcctPwdForm] = useState(false);
  const [acctNewPwd, setAcctNewPwd] = useState('');
  const [acctConfirmPwd, setAcctConfirmPwd] = useState('');
  const [acctPwdBusy, setAcctPwdBusy] = useState(false);
  const [acctPwdFeedback, setAcctPwdFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [dashboardBanner, setDashboardBanner] = useState<string>('');

  useEffect(() => {
    document.title = 'Patient Dashboard | Skin Triage — Skin Progress & Assessments';
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams(location.search);
    if (qs.get('setup') === '1') {
      setSetupParamActive(true);
    }
  }, [location.search]);

  const userId = user?.id || null;
  useEffect(() => {
    if (userId) {
      void refreshPortal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Populate encrypted profile form from TrueVault profilePii
  useEffect(() => {
    if (profilePii) {
      setPfFirstName(profilePii.firstName || '');
      setPfLastName(profilePii.lastName || '');
      setPfDob(profilePii.dob || '');
      setPfPhone(profilePii.phone || '');
      setPfZip(profilePii.zip || '');
    }
  }, [profilePii]);

  // Auto-select latest submission
  useEffect(() => {
    if (submissions.length > 0 && !submissions.some((s) => s.trackingId === selectedId)) {
      setSelectedId(submissions[0].trackingId);
    }
  }, [submissions, selectedId]);

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.trackingId === selectedId) || submissions[0] || null,
    [submissions, selectedId]
  );

  // Map any parent_tracking_id -> child retake trackingId so we don't show duplicate Retake buttons
  const retakeChildByParent = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of submissions) {
      if (s.isRetake && s.parentTrackingId) {
        map.set(s.parentTrackingId, s.trackingId);
      }
    }
    return map;
  }, [submissions]);

  const forcePasswordGate = Boolean(user && (mustChangePassword || setupParamActive));

  // Automatically record consumer_viewed_at when signed-in patient views a ready assessment
  useEffect(() => {
    if (!user || forcePasswordGate || !selectedSubmission) return;
    const isReady =
      selectedSubmission.status === 'Reviewed' ||
      selectedSubmission.status === 'Photo Retake Requested';
    if (!isReady || selectedSubmission.consumerViewedAt) return;
    if (viewedTrackedRef.current.has(selectedSubmission.trackingId)) return;

    viewedTrackedRef.current.add(selectedSubmission.trackingId);
    void recordSubmissionAction(selectedSubmission.trackingId, { action: 'mark_viewed' });
  }, [user, forcePasswordGate, selectedSubmission, recordSubmissionAction]);

  useEffect(() => {
    document.body.style.overflow = forcePasswordGate ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [forcePasswordGate]);

  const handleForcedPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPassword.length < 8) {
      setPwdError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwdError('Passwords do not match.');
      return;
    }
    setPwdBusy(true);
    try {
      const res = await completeFirstTimePassword(newPassword);
      if (!res.ok) {
        setPwdError(res.error || 'Could not update password. Please try again.');
        return;
      }
      setSetupParamActive(false);
      setNewPassword('');
      setConfirmNewPassword('');
      setDashboardBanner('Password saved! Your Patient Dashboard is now unlocked.');
      window.setTimeout(() => setDashboardBanner(''), 5000);
      if (window.location.search.includes('setup=1')) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    } finally {
      setPwdBusy(false);
    }
  };

  const handleAccountPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setAcctPwdFeedback(null);
    if (acctNewPwd.length < 8) {
      setAcctPwdFeedback({ tone: 'err', text: 'Password must be at least 8 characters long.' });
      return;
    }
    if (acctNewPwd !== acctConfirmPwd) {
      setAcctPwdFeedback({ tone: 'err', text: 'Passwords do not match.' });
      return;
    }
    setAcctPwdBusy(true);
    try {
      const res = await completeFirstTimePassword(acctNewPwd);
      if (!res.ok) {
        setAcctPwdFeedback({ tone: 'err', text: res.error || 'Could not update password. Please try again.' });
        return;
      }
      setAcctNewPwd('');
      setAcctConfirmPwd('');
      setShowAcctPwdForm(false);
      setAcctPwdFeedback({ tone: 'ok', text: 'Your password has been updated successfully.' });
    } finally {
      setAcctPwdBusy(false);
    }
  };

  const handleRecordDecision = async (
    trackingId: string,
    decision: 'booked_provider' | 'own_provider' | 'followup_scheduled' | 'viewed_resources',
    notes?: string
  ) => {
    setActionBusy(true);
    setActionFeedback('');
    const res = await recordSubmissionAction(trackingId, {
      action: 'record_decision',
      decision,
      notes
    });
    setActionBusy(false);
    if (res.ok) {
      setShowOwnProviderBox(false);
      setOwnProviderNote('');
      setActionFeedback('Your care decision has been recorded and timestamped in your account.');
    } else {
      setActionFeedback(res.error || 'Unable to save decision right now.');
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPfSaving(true);
    setPfFeedback(null);
    const res = await updateProfilePii({
      firstName: pfFirstName.trim(),
      lastName: pfLastName.trim(),
      dob: pfDob.trim(),
      phone: pfPhone.trim(),
      zip: pfZip.trim()
    });
    setPfSaving(false);
    if (res.ok) {
      setPfFeedback({
        tone: 'ok',
        text: 'Encrypted contact profile saved. Future 3–6 month follow-ups and retakes will auto-fill.'
      });
    } else {
      setPfFeedback({
        tone: 'err',
        text: res.error || 'Unable to update encrypted profile right now.'
      });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = reqInput.trim();
    if (!id) return;
    setLookupError('');
    try {
      const res = await fetch(`/api/track/${encodeURIComponent(id)}`);
      const json = await res.json();
      if (json.success && json.data) {
        setRecord(json.data);
      } else {
        setRecord(null);
        setLookupError('No submission found for that Request ID. Please double-check the ID or sign in to view your account.');
      }
    } catch {
      setRecord(null);
      setLookupError('Unable to check Request ID status right now. Please try again in a moment.');
    }
  };

  // Dashboard KPI counts
  const readyCount = submissions.filter((s) => s.status === 'Reviewed').length;
  const actionNeededCount = submissions.filter(
    (s) =>
      ((s.status === 'Photo Retake Requested' || s.assessment === 'retake') &&
        !retakeChildByParent.has(s.trackingId)) ||
      (s.assessment === 'suspicious' && !s.consumerDecision)
  ).length;

  const badgeStyleFor = (item: PortalSubmissionItem) => {
    if (item.status === 'Photo Retake Requested' || item.assessment === 'retake') {
      return { bg: '#FFFBEB', border: '#FDE68A', color: '#B45309', label: 'Retake Requested (Free)' };
    }
    if (item.assessment === 'suspicious') {
      return { bg: '#FEF2F2', border: '#FECACA', color: '#B91C1C', label: 'Suspicious · See Provider' };
    }
    if (item.assessment === 'not_suspicious') {
      return { bg: '#ECFDF5', border: '#A7F3D0', color: '#047857', label: 'Not Suspicious at This Time' };
    }
    return { bg: '#F0F9FF', border: '#BAE6FD', color: '#0369A1', label: 'In Clinical Review' };
  };

  return (
    <div style={{ background: '#F5FAFC', minHeight: '100vh' }}>
      {/* Clean Portal Header (App-focused, no marketing navbar clutter) */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          background:
            'linear-gradient(#FFFFFF, #FFFFFF) padding-box, linear-gradient(90deg, #003858 0%, #006890 55%, #18B0B0 100%) border-box',
          borderTop: '3px solid transparent',
          borderBottom: '1px solid #D6E6EE',
          boxShadow: '0 1px 3px rgba(0, 56, 88, 0.05)'
        }}
      >
        <div
          style={{
            maxWidth: '1160px',
            margin: '0 auto',
            padding: '0.85rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Link to="/" title="Skin Triage Home" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
              <img src="/assets/logo-mark.png" alt="Skin Triage" style={{ height: '28px', width: 'auto' }} />
            </Link>
            <h1 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#003858', margin: 0, letterSpacing: '-0.01em' }}>
              My Screenings
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 0.9rem',
                  borderRadius: '8px',
                  border: '1px solid #C7DCE7',
                  background: '#FFFFFF',
                  color: '#003858',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                Sign Out
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openLoginModal()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.45rem 0.9rem',
                    borderRadius: '8px',
                    border: '1px solid #C7DCE7',
                    background: '#FFFFFF',
                    color: '#003858',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Log In
                </button>
                <Link to="/submit" className="btn-primary" style={{ padding: '0.48rem 0.95rem', fontSize: '0.84rem' }}>
                  + New Screening
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main style={{ maxWidth: '1160px', margin: '0 auto', padding: '1.5rem 1.25rem 4rem 1.25rem' }}>
        {!user && (
          <div style={{ marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#003858', margin: '0 0 0.25rem' }}>
              Track Your Skin Screening
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: 0 }}>
              Sign in to view your private assessments, 3–6 month follow-up history, and remaining credits — or look up a Request ID below.
            </p>
          </div>
        )}
        {user ? (
          <>
            {dashboardBanner && (
              <div
                role="status"
                style={{
                  marginBottom: '1.1rem',
                  padding: '0.75rem 1rem',
                  borderRadius: '10px',
                  background: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  color: '#065F46',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem'
                }}
              >
                <span>✓ {dashboardBanner}</span>
                <button
                  type="button"
                  onClick={() => setDashboardBanner('')}
                  aria-label="Dismiss notification"
                  style={{ border: 'none', background: 'transparent', color: '#065F46', fontWeight: 800, cursor: 'pointer', fontSize: '1rem', lineHeight: 1 }}
                >
                  ×
                </button>
              </div>
            )}

            {/* KPI Summary Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
              <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderTop: '3px solid var(--brand-teal-500)', borderRadius: 'var(--radius-lg)', padding: '1.15rem 1.35rem', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                    Prepaid Credits Remaining
                  </div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: creditsRemaining > 0 ? '#0F766E' : '#64748B', background: creditsRemaining > 0 ? '#F0FDFA' : '#F1F5F9', border: creditsRemaining > 0 ? '1px solid #99F6E4' : '1px solid #E2E8F0', borderRadius: '999px', padding: '0.1rem 0.5rem' }}>
                    {creditsRemaining <= 5 ? `${creditsRemaining}/5 pack` : `${creditsRemaining} credits`}
                  </span>
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--brand-navy-900)', marginTop: '0.2rem', lineHeight: 1.1 }}>
                  {creditsRemaining}
                </div>
                <div
                  role="progressbar"
                  aria-label="Prepaid screening credits remaining"
                  aria-valuenow={Math.min(5, creditsRemaining)}
                  aria-valuemin={0}
                  aria-valuemax={5}
                  style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '5px', margin: '0.55rem 0 0.45rem' }}
                >
                  {[0, 1, 2, 3, 4].map((slot) => {
                    const filled = slot < Math.min(5, creditsRemaining);
                    return (
                      <div
                        key={slot}
                        style={{
                          height: '6px',
                          borderRadius: '999px',
                          background: filled
                            ? 'linear-gradient(90deg, #008779, #0086E6)'
                            : '#E2E8F0',
                          transition: 'background 0.25s ease'
                        }}
                      />
                    );
                  })}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {creditsRemaining > 5
                    ? 'Combined from prepaid 5-packs · Retakes always free (0 credits)'
                    : creditsRemaining > 0
                    ? '$9.99 bundle · Retakes always free (0 credits)'
                    : '$9.99 for 5 screenings · Retakes always free'}
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderTop: '3px solid var(--brand-cyan-500)', borderRadius: 'var(--radius-lg)', padding: '1.15rem 1.35rem', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                  Total Screenings
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--brand-navy-900)', marginTop: '0.25rem' }}>
                  {submissions.length}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                  Signed in as {user.email}
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderTop: '3px solid #10B981', borderRadius: 'var(--radius-lg)', padding: '1.15rem 1.35rem', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                  Assessments Ready
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--brand-navy-900)', marginTop: '0.25rem' }}>
                  {readyCount}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                  Provider assessments &amp; follow-up plans
                </div>
              </div>

              <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderTop: actionNeededCount > 0 ? '3px solid #F59E0B' : '3px solid #94A3B8', borderRadius: 'var(--radius-lg)', padding: '1.15rem 1.35rem', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                  Action Needed
                </div>
                <div style={{ fontSize: '1.85rem', fontWeight: 800, color: actionNeededCount > 0 ? '#B45309' : 'var(--brand-navy-900)', marginTop: '0.25rem' }}>
                  {actionNeededCount}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                  {actionNeededCount > 0 ? 'Free retake or next step waiting' : 'All caught up'}
                </div>
              </div>
            </div>

            {/* Dashboard Tab Switcher */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem' }}>
              <div style={{ display: 'inline-flex', background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: '10px', padding: '0.25rem', gap: '0.25rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setActiveTab('assessments')}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: activeTab === 'assessments' ? 'var(--brand-navy-900)' : 'transparent',
                    color: activeTab === 'assessments' ? '#FFFFFF' : 'var(--text-secondary)'
                  }}
                >
                  My Assessments &amp; Timeline ({submissions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: activeTab === 'profile' ? 'var(--brand-navy-900)' : 'transparent',
                    color: activeTab === 'profile' ? '#FFFFFF' : 'var(--text-secondary)'
                  }}
                >
                  Encrypted Contact Profile
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('lookup')}
                  style={{
                    padding: '0.55rem 1rem',
                    borderRadius: '7px',
                    border: 'none',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: activeTab === 'lookup' ? 'var(--brand-navy-900)' : 'transparent',
                    color: activeTab === 'lookup' ? '#FFFFFF' : 'var(--text-secondary)'
                  }}
                >
                  Request ID Lookup
                </button>
              </div>

              <Link to="/submit" className="btn-primary" style={{ padding: '0.6rem 1.15rem', fontSize: '0.86rem' }}>
                + Start New Screening
              </Link>
            </div>

            {/* TAB 1: My Assessments & Skin Progress Timeline */}
            {activeTab === 'assessments' && (
              <>
                {submissions.length === 0 ? (
                  <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', padding: '3rem 1.5rem', textAlign: 'center', boxShadow: 'var(--shadow-sm)' }}>
                    <h2 style={{ fontSize: '1.35rem', color: 'var(--brand-navy-900)', marginBottom: '0.5rem' }}>
                      No Screenings Linked Yet
                    </h2>
                    <p style={{ color: 'var(--text-muted)', maxWidth: '480px', margin: '0 auto 1.5rem', fontSize: '0.92rem', lineHeight: 1.6 }}>
                      When you submit photos of a skin spot, your encrypted progress timeline, reviewing provider assessments, 3–6 month follow-up reminders, and any free retake requests will appear here.
                    </p>
                    <Link to="/submit" className="btn-primary">
                      Start Your First Screening
                    </Link>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
                    {/* Left Timeline Column */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {submissions.map((item) => {
                        const badge = badgeStyleFor(item);
                        const isSelected = selectedSubmission?.trackingId === item.trackingId;
                        const fu = computeFollowupStatus(item);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setSelectedId(item.trackingId);
                              setActionFeedback('');
                              setShowOwnProviderBox(false);
                            }}
                            style={{
                              textAlign: 'left',
                              width: '100%',
                              padding: '1rem 1.1rem',
                              borderRadius: 'var(--radius-lg)',
                              border: isSelected ? '2px solid var(--brand-cyan-500)' : '1px solid var(--border-light)',
                              background: isSelected ? '#F8FCFF' : '#FFFFFF',
                              boxShadow: isSelected ? 'var(--shadow-md)' : 'var(--shadow-sm)',
                              cursor: 'pointer'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                              <strong style={{ fontFamily: 'monospace', fontSize: '0.98rem', color: 'var(--brand-navy-900)' }}>
                                #{item.trackingId}
                              </strong>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                {item.date}
                              </span>
                            </div>

                            <div style={{ marginBottom: '0.45rem' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '999px',
                                  background: badge.bg,
                                  border: `1px solid ${badge.border}`,
                                  color: badge.color
                                }}
                              >
                                {badge.label}
                              </span>
                            </div>

                            {item.parentTrackingId && (
                              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0F766E', marginBottom: '0.25rem' }}>
                                {item.isRetake
                                  ? `↳ Free Retake of #${item.parentTrackingId} (0 credits)`
                                  : `↳ Follow-Up to #${item.parentTrackingId}`}
                              </div>
                            )}

                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              {item.lesionLocation ? `Spot: ${item.lesionLocation}` : 'Skin area mapped'}
                              {item.photoCount > 0 ? ` · ${item.photoCount} encrypted photo${item.photoCount === 1 ? '' : 's'}` : ''}
                            </div>

                            {fu && (
                              <div style={{ marginTop: '0.45rem', fontSize: '0.74rem', fontWeight: 600, color: fu.dueNow ? '#B45309' : '#0F766E' }}>
                                {fu.dueNow
                                  ? `Follow-up due now (${fu.monthsLabel} window)`
                                  : `Next check-in: ${fu.targetDate} (${fu.monthsLabel})`}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Right Detailed Clinical Progress Panel */}
                    {selectedSubmission && (() => {
                      const badge = badgeStyleFor(selectedSubmission);
                      const fu = computeFollowupStatus(selectedSubmission);
                      const existingRetakeId = retakeChildByParent.get(selectedSubmission.trackingId);
                      const isRetakeNeeded =
                        selectedSubmission.status === 'Photo Retake Requested' ||
                        selectedSubmission.assessment === 'retake';
                      const isSuspicious = selectedSubmission.assessment === 'suspicious';
                      const isNotSuspicious = selectedSubmission.assessment === 'not_suspicious';

                      return (
                        <div style={{ background: '#FFFFFF', border: '1px solid var(--border-clinical)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-md)' }}>
                          {/* Card Header */}
                          <div style={{ background: 'linear-gradient(135deg, var(--brand-navy-900) 0%, var(--brand-navy-800) 100%)', color: '#FFFFFF', padding: '1.4rem 1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                            <div>
                              <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--brand-teal-400)', fontWeight: 700 }}>
                                {selectedSubmission.isRetake
                                  ? `Free Retake · Linked to #${selectedSubmission.parentTrackingId}`
                                  : selectedSubmission.parentTrackingId
                                    ? `Follow-Up Assessment · Linked to #${selectedSubmission.parentTrackingId}`
                                    : 'Encrypted Clinical Assessment Record'}
                              </div>
                              <h2 style={{ fontSize: '1.45rem', color: '#FFFFFF', margin: '0.2rem 0' }}>
                                Request #{selectedSubmission.trackingId}
                              </h2>
                              <div style={{ fontSize: '0.8rem', color: '#CBD5E1' }}>
                                Submitted {selectedSubmission.date}
                                {selectedSubmission.lesionLocation ? ` · Area: ${selectedSubmission.lesionLocation}` : ''}
                                {selectedSubmission.consumerViewedAt ? ` · Viewed ${formatShortDate(selectedSubmission.consumerViewedAt)}` : ''}
                              </div>
                            </div>
                            <span
                              style={{
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                padding: '0.35rem 0.85rem',
                                borderRadius: '999px',
                                background: badge.bg,
                                border: `1px solid ${badge.border}`,
                                color: badge.color
                              }}
                            >
                              {badge.label}
                            </span>
                          </div>

                          <div style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
                            {/* FREE RETAKE ACTION BANNER */}
                            {isRetakeNeeded && (
                              <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 'var(--radius-md)', padding: '1.15rem 1.25rem' }}>
                                <div style={{ fontWeight: 700, color: '#92400E', fontSize: '0.96rem', marginBottom: '0.35rem' }}>
                                  Clearer Photo Requested — Free Retake ($0 · Uses 0 Credits)
                                </div>
                                <p style={{ fontSize: '0.86rem', color: '#78350F', margin: '0 0 0.85rem', lineHeight: 1.55 }}>
                                  Your reviewing provider could not clearly evaluate the submitted photo. Per Skin Triage policy, retaking an unreadable submission never costs another fee or deducts from your 5 credits.
                                </p>
                                {existingRetakeId ? (
                                  <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => setSelectedId(existingRetakeId)}
                                    style={{ fontSize: '0.84rem' }}
                                  >
                                    View Submitted Free Retake (#{existingRetakeId}) →
                                  </button>
                                ) : (
                                  <Link
                                    to={`/submit?retake=${encodeURIComponent(selectedSubmission.trackingId)}`}
                                    className="btn-primary"
                                    style={{ fontSize: '0.86rem' }}
                                  >
                                    Submit Free Retake Photos (0 Credits)
                                  </Link>
                                )}
                              </div>
                            )}

                            {/* SUSPICIOUS ASSESSMENT ALERT */}
                            {isSuspicious && (
                              <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 'var(--radius-md)', padding: '1.15rem 1.25rem' }}>
                                <div style={{ fontWeight: 700, color: '#991B1B', fontSize: '0.98rem', marginBottom: '0.3rem' }}>
                                  Assessment: Suspicious — Prompt In-Person Evaluation Recommended
                                </div>
                                <p style={{ fontSize: '0.86rem', color: '#7F1D1D', margin: 0, lineHeight: 1.55 }}>
                                  This is an assessment (not a definitive medical diagnosis). Your reviewing provider recommends that you be seen in person as soon as possible. Please choose your next step below so your care team can record your preference.
                                </p>
                              </div>
                            )}

                            {/* NOT SUSPICIOUS AT THIS TIME + 3–6 MONTH FOLLOW-UP CARD */}
                            {isNotSuspicious && fu && (
                              <div style={{ background: '#F0FDFA', border: '1px solid #99F6E4', borderRadius: 'var(--radius-md)', padding: '1.15rem 1.25rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                                  <div>
                                    <div style={{ fontWeight: 700, color: '#0F766E', fontSize: '0.96rem', marginBottom: '0.3rem' }}>
                                      Assessment: Not Suspicious at This Time · {fu.monthsLabel} Follow-Up
                                    </div>
                                    <p style={{ fontSize: '0.85rem', color: '#115E59', margin: 0, lineHeight: 1.55, maxWidth: '520px' }}>
                                      At this time your concern does not appear immediately concerning. Your reviewing provider recommends taking another photo of the same concern in <strong>{fu.monthsLabel}</strong> (target: <strong>{fu.targetDate}</strong>) and sending it back to the <strong>same provider</strong> to check for any change.
                                    </p>
                                  </div>
                                  <Link
                                    to={`/submit?followup=${encodeURIComponent(selectedSubmission.trackingId)}`}
                                    className="btn-primary"
                                    style={{ fontSize: '0.84rem', flexShrink: 0 }}
                                  >
                                    Submit Follow-Up to Same Provider
                                  </Link>
                                </div>
                              </div>
                            )}

                            {/* Provider & Assessment Summary */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.1rem', paddingBottom: '1.1rem', borderBottom: '1px solid var(--border-light)' }}>
                              <div>
                                <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--text-muted)' }}>
                                  Reviewing Provider
                                </div>
                                <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginTop: '0.2rem' }}>
                                  {selectedSubmission.provider
                                    ? `${selectedSubmission.provider.name}${selectedSubmission.provider.credentials ? `, ${selectedSubmission.provider.credentials}` : ''}`
                                    : 'Assigned Board-Certified Dermatologist'}
                                </div>
                                {selectedSubmission.provider?.practiceName && (
                                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                                    {selectedSubmission.provider.practiceName}
                                  </div>
                                )}
                                {selectedSubmission.provider?.phone && (
                                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                                    Phone: {selectedSubmission.provider.phone}
                                  </div>
                                )}
                              </div>

                              <div>
                                <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--text-muted)' }}>
                                  Clinical Assessment
                                </div>
                                <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--brand-teal-600)', marginTop: '0.2rem' }}>
                                  {selectedSubmission.assessmentLabel}
                                </div>
                                {selectedSubmission.assessmentNextStep && (
                                  <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--brand-navy-900)', marginTop: '0.2rem' }}>
                                    Recommended next step: {selectedSubmission.assessmentNextStep}
                                  </div>
                                )}
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                                  Assessment only — not a medical diagnosis
                                </div>
                              </div>
                            </div>

                            {/* Provider Notes */}
                            <div>
                              <h3 style={{ fontSize: '0.96rem', color: 'var(--brand-navy-900)', margin: '0 0 0.5rem' }}>
                                Provider Notes &amp; Guidance
                              </h3>
                              <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1rem 1.15rem', fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.6 }}>
                                {selectedSubmission.notes}
                              </div>
                            </div>

                            {/* Provider Booking & Educational Materials (Attachment B) */}
                            {selectedSubmission.provider &&
                              (selectedSubmission.provider.bookingLinkInPerson ||
                                selectedSubmission.provider.bookingLinkTelehealth ||
                                selectedSubmission.provider.materialsLinks.length > 0) && (
                                <div style={{ background: '#F8FAFC', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1rem 1.15rem' }}>
                                  <div style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--brand-navy-900)', marginBottom: '0.6rem' }}>
                                    Practice Resources &amp; Appointment Links
                                  </div>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginBottom: selectedSubmission.provider.materialsLinks.length ? '0.75rem' : 0 }}>
                                    {selectedSubmission.provider.bookingLinkInPerson && (
                                      <a
                                        href={selectedSubmission.provider.bookingLinkInPerson}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn-primary"
                                        style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
                                      >
                                        Book In-Person Appointment
                                      </a>
                                    )}
                                    {selectedSubmission.provider.bookingLinkTelehealth && (
                                      <a
                                        href={selectedSubmission.provider.bookingLinkTelehealth}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn-secondary"
                                        style={{ fontSize: '0.82rem', padding: '0.45rem 0.9rem' }}
                                      >
                                        Book Telehealth Visit
                                      </a>
                                    )}
                                  </div>
                                  {selectedSubmission.provider.materialsLinks.length > 0 && (
                                    <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                                      {selectedSubmission.provider.materialsLinks.map((mat, i) => (
                                        <li key={i}>
                                          <a href={mat.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand-cyan-500)', fontWeight: 600 }}>
                                            {mat.title}
                                          </a>{' '}
                                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>({mat.kind})</span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              )}

                            {/* CONSUMER NEXT-STEP & LEGAL PROOF CAPTURE (Barry's CONSUMERS.docx A / B / C) */}
                            {(isSuspicious || isNotSuspicious) && (
                              <div style={{ border: '1px solid #CBD5E1', borderRadius: 'var(--radius-md)', padding: '1.15rem 1.25rem', background: '#FFFFFF' }}>
                                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.3rem' }}>
                                  Confirm Your Next Step
                                </div>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 0.85rem' }}>
                                  Let your reviewing care team know how you plan to proceed (saved with a timestamp for your records).
                                </p>

                                {selectedSubmission.consumerDecision && (
                                  <div style={{ marginBottom: '0.85rem', padding: '0.7rem 0.9rem', borderRadius: '8px', background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46', fontSize: '0.82rem' }}>
                                    <strong>Recorded Decision:</strong> {decisionHumanLabel(selectedSubmission.consumerDecision)}
                                    {selectedSubmission.consumerDecisionAt && (
                                      <span> · {formatDateTime(selectedSubmission.consumerDecisionAt)}</span>
                                    )}
                                    {selectedSubmission.consumerDecisionNotes && (
                                      <div style={{ marginTop: '0.25rem', fontStyle: 'italic' }}>
                                        Note: &ldquo;{selectedSubmission.consumerDecisionNotes}&rdquo;
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                                  {isSuspicious ? (
                                    <button
                                      type="button"
                                      disabled={actionBusy}
                                      className="btn-primary"
                                      style={{ fontSize: '0.82rem', padding: '0.5rem 0.95rem' }}
                                      onClick={() => void handleRecordDecision(selectedSubmission.trackingId, 'booked_provider')}
                                    >
                                      A. Schedule with Assigned Provider
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={actionBusy}
                                      className="btn-primary"
                                      style={{ fontSize: '0.82rem', padding: '0.5rem 0.95rem' }}
                                      onClick={() => void handleRecordDecision(selectedSubmission.trackingId, 'followup_scheduled')}
                                    >
                                      A. Confirm 3–6 Month Skin Triage Follow-Up
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    className="btn-secondary"
                                    style={{ fontSize: '0.82rem', padding: '0.5rem 0.95rem' }}
                                    onClick={() => setShowOwnProviderBox((v) => !v)}
                                  >
                                    B. Take Assessment to My Own Provider
                                  </button>

                                  <button
                                    type="button"
                                    disabled={actionBusy}
                                    className="btn-ghost"
                                    style={{ fontSize: '0.82rem', padding: '0.5rem 0.85rem', color: 'var(--brand-navy-900)' }}
                                    onClick={async () => {
                                      await handleRecordDecision(selectedSubmission.trackingId, 'viewed_resources');
                                      navigate('/about');
                                    }}
                                  >
                                    C. View Assistance Locations (/about) →
                                  </button>
                                </div>

                                {showOwnProviderBox && (
                                  <div style={{ marginTop: '0.85rem', padding: '0.85rem', borderRadius: '8px', background: 'var(--bg-subtle)', border: '1px solid var(--border-light)' }}>
                                    <label className="form-label" htmlFor="own-provider-note" style={{ fontSize: '0.8rem' }}>
                                      Confirm you choose to take this assessment to your own healthcare provider (optional note):
                                    </label>
                                    <input
                                      id="own-provider-note"
                                      type="text"
                                      className="form-input"
                                      placeholder="e.g. Sharing with my primary care doctor or dermatologist"
                                      value={ownProviderNote}
                                      onChange={(e) => setOwnProviderNote(e.target.value)}
                                      style={{ marginBottom: '0.6rem' }}
                                    />
                                    <button
                                      type="button"
                                      disabled={actionBusy}
                                      className="btn-primary"
                                      style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem' }}
                                      onClick={() =>
                                        void handleRecordDecision(
                                          selectedSubmission.trackingId,
                                          'own_provider',
                                          ownProviderNote
                                        )
                                      }
                                    >
                                      Save My Decision (Proof on File)
                                    </button>
                                  </div>
                                )}

                                {actionFeedback && (
                                  <p style={{ marginTop: '0.65rem', marginBottom: 0, fontSize: '0.8rem', fontWeight: 600, color: '#0F766E' }}>
                                    {actionFeedback}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: Account Information + Encrypted Contact Profile (TrueVault) */}
            {activeTab === 'profile' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
                {/* Left Column: Account Information + Change Password + Sign Out */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', padding: '1.75rem', boxShadow: 'var(--shadow-sm)' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', fontWeight: 700, color: '#0369A1', background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '999px', padding: '0.25rem 0.7rem', marginBottom: '0.8rem' }}>
                      Account &amp; Security
                    </div>
                    <h2 style={{ fontSize: '1.3rem', color: 'var(--brand-navy-900)', margin: '0 0 0.35rem' }}>
                      Account Information
                    </h2>
                    <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: '0 0 1.25rem', lineHeight: 1.55 }}>
                      Your Skin Triage sign-in details, membership date, and password controls.
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', paddingBottom: '1.25rem', borderBottom: '1px solid var(--border-light)' }}>
                      <div>
                        <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>
                          Email
                        </div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--brand-navy-900)', wordBreak: 'break-word' }}>
                          {user.email || '—'}
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
                        <div>
                          <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>
                            Member Since
                          </div>
                          <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {formatShortDate(user.created_at) || 'Active Member'}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', marginBottom: '0.2rem' }}>
                            Account Role
                          </div>
                          <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'capitalize' }}>
                            {role === 'admin'
                              ? 'Administrator'
                              : role === 'dermatologist' || role === 'practice_admin'
                                ? 'Clinical Provider'
                                : 'Patient'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Inline Change Password Control */}
                    <div style={{ marginTop: '1.15rem' }}>
                      {acctPwdFeedback && (
                        <div
                          style={{
                            marginBottom: '0.9rem',
                            padding: '0.7rem 0.9rem',
                            borderRadius: '8px',
                            fontSize: '0.84rem',
                            fontWeight: 600,
                            background: acctPwdFeedback.tone === 'ok' ? '#ECFDF5' : '#FEF2F2',
                            border: acctPwdFeedback.tone === 'ok' ? '1px solid #A7F3D0' : '1px solid #FECACA',
                            color: acctPwdFeedback.tone === 'ok' ? '#065F46' : '#B91C1C'
                          }}
                        >
                          {acctPwdFeedback.text}
                        </div>
                      )}

                      {!showAcctPwdForm ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAcctPwdFeedback(null);
                            setShowAcctPwdForm(true);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                            padding: '0.62rem 1rem',
                            borderRadius: '10px',
                            border: '1px solid var(--border-light)',
                            background: '#F8FAFC',
                            color: 'var(--brand-navy-900)',
                            fontSize: '0.86rem',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          Change Password
                        </button>
                      ) : (
                        <form onSubmit={handleAccountPasswordChange} style={{ background: '#F8FAFC', border: '1px solid var(--border-light)', borderRadius: '12px', padding: '1rem' }}>
                          <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.75rem' }}>
                            Update Account Password
                          </div>
                          <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                            <label className="form-label" htmlFor="acct-new-pwd">New Password (min 8 characters)</label>
                            <input
                              id="acct-new-pwd"
                              type="password"
                              className="form-input"
                              minLength={8}
                              required
                              disabled={acctPwdBusy}
                              autoComplete="new-password"
                              value={acctNewPwd}
                              onChange={(e) => setAcctNewPwd(e.target.value)}
                              placeholder="Enter new password"
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: '0.9rem' }}>
                            <label className="form-label" htmlFor="acct-confirm-pwd">Confirm New Password</label>
                            <input
                              id="acct-confirm-pwd"
                              type="password"
                              className="form-input"
                              minLength={8}
                              required
                              disabled={acctPwdBusy}
                              autoComplete="new-password"
                              value={acctConfirmPwd}
                              onChange={(e) => setAcctConfirmPwd(e.target.value)}
                              placeholder="Re-enter new password"
                            />
                          </div>
                          {acctPwdBusy && (
                            <div
                              role="status"
                              aria-live="polite"
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                marginBottom: '0.75rem',
                                padding: '0.55rem 0.75rem',
                                borderRadius: '8px',
                                background: '#F0F9FF',
                                border: '1px solid #BAE6FD',
                                color: '#0369A1',
                                fontSize: '0.82rem',
                                fontWeight: 600
                              }}
                            >
                              <InlineSpinner size={15} color="#0284C7" />
                              <span>Updating your password securely...</span>
                            </div>
                          )}
                          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                            <button
                              type="submit"
                              disabled={acctPwdBusy}
                              className="btn-primary"
                              style={{ padding: '0.55rem 1.05rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                            >
                              {acctPwdBusy && <InlineSpinner size={14} color="#FFFFFF" />}
                              <span>{acctPwdBusy ? 'Updating Password...' : 'Save New Password'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={acctPwdBusy}
                              onClick={() => {
                                setShowAcctPwdForm(false);
                                setAcctNewPwd('');
                                setAcctConfirmPwd('');
                                setAcctPwdFeedback(null);
                              }}
                              style={{
                                padding: '0.55rem 0.95rem',
                                borderRadius: '10px',
                                border: '1px solid var(--border-light)',
                                background: '#FFFFFF',
                                color: 'var(--text-secondary)',
                                fontSize: '0.85rem',
                                fontWeight: 600,
                                cursor: acctPwdBusy ? 'not-allowed' : 'pointer',
                                opacity: acctPwdBusy ? 0.6 : 1
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>

                  {/* Clean Sign Out Bar */}
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    style={{
                      width: '100%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      padding: '0.85rem 1.25rem',
                      borderRadius: 'var(--radius-lg)',
                      border: '1px solid #FECACA',
                      background: '#FFFFFF',
                      color: '#DC2626',
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    Sign Out
                  </button>
                </div>

                {/* Right Column: Encrypted Contact Profile (TrueVault) */}
                <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', padding: '1.75rem', boxShadow: 'var(--shadow-sm)' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', fontWeight: 700, color: '#0F766E', background: '#F0FDFA', border: '1px solid #99F6E4', borderRadius: '999px', padding: '0.25rem 0.7rem', marginBottom: '0.8rem' }}>
                    HIPAA-Encrypted Contact Vault
                  </div>
                  <h2 style={{ fontSize: '1.3rem', color: 'var(--brand-navy-900)', margin: '0 0 0.35rem' }}>
                    Your Encrypted Contact Information
                  </h2>
                  <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: '0 0 1.25rem', lineHeight: 1.55 }}>
                    Your personal contact details are stored in an encrypted HIPAA vault — strictly separated from your de-identified clinical records. Saving them here auto-fills future 3–6 month follow-ups and free retakes.
                  </p>

                  <form onSubmit={handleProfileSave}>
                    <div className="form-grid-2" style={{ gap: '0.9rem' }}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-first">First Name</label>
                        <input id="pf-first" type="text" className="form-input" value={pfFirstName} onChange={(e) => setPfFirstName(e.target.value)} placeholder="First name" />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-last">Last Name</label>
                        <input id="pf-last" type="text" className="form-input" value={pfLastName} onChange={(e) => setPfLastName(e.target.value)} placeholder="Last name" />
                      </div>
                    </div>

                    <div className="form-grid-2" style={{ gap: '0.9rem' }}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-dob">Date of Birth</label>
                        <input id="pf-dob" type="date" className="form-input" value={pfDob} onChange={(e) => setPfDob(e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="pf-phone">Phone Number</label>
                        <input id="pf-phone" type="tel" className="form-input" value={pfPhone} onChange={(e) => setPfPhone(e.target.value)} placeholder="(555) 123-4567" />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="pf-zip">ZIP Code</label>
                      <input id="pf-zip" type="text" className="form-input" maxLength={10} value={pfZip} onChange={(e) => setPfZip(e.target.value)} placeholder="32159" />
                    </div>

                    {pfFeedback && (
                      <div
                        style={{
                          marginBottom: '1rem',
                          padding: '0.7rem 0.9rem',
                          borderRadius: '8px',
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          background: pfFeedback.tone === 'ok' ? '#ECFDF5' : '#FEF2F2',
                          border: pfFeedback.tone === 'ok' ? '1px solid #A7F3D0' : '1px solid #FECACA',
                          color: pfFeedback.tone === 'ok' ? '#065F46' : '#B91C1C'
                        }}
                      >
                        {pfFeedback.text}
                      </div>
                    )}

                    <button type="submit" disabled={pfSaving} className="btn-primary">
                      {pfSaving ? 'Encrypting & Saving...' : 'Save Encrypted Profile'}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* TAB 3: Request ID Lookup */}
            {activeTab === 'lookup' && (
              <div style={{ maxWidth: '760px' }}>
                <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', boxShadow: 'var(--shadow-sm)', marginBottom: '1.5rem' }}>
                  <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      id="portal-req-id"
                      className="form-input"
                      aria-label="Request ID"
                      placeholder="Enter Request ID (e.g. ST-9482)"
                      required
                      value={reqInput}
                      onChange={(e) => setReqInput(e.target.value)}
                      style={{ flex: '1 1 200px', minWidth: 0, fontWeight: 700, textTransform: 'uppercase', fontFamily: 'monospace' }}
                    />
                    <button type="submit" className="btn-primary">Look Up Request ID</button>
                  </form>
                  {lookupError && (
                    <p role="alert" style={{ marginTop: '0.75rem', marginBottom: 0, fontSize: '0.84rem', color: '#B91C1C', fontWeight: 600 }}>
                      {lookupError}
                    </p>
                  )}
                </div>

                {record && (
                  <div style={{ background: '#FFFFFF', border: '1px solid var(--border-clinical)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', boxShadow: 'var(--shadow-sm)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                      <h3 style={{ margin: 0, color: 'var(--brand-navy-900)' }}>Request #{record.id}</h3>
                      <span className={record.status === 'Reviewed' ? 'status-badge reviewed' : 'status-badge pending'}>
                        {record.status}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0 0 0.75rem' }}>
                      {record.date || 'Submitted Recently'} · {record.triageCategory}
                    </p>
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', margin: 0, lineHeight: 1.6 }}>
                      {record.notes}
                    </p>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          /* SIGNED-OUT GUEST VIEW */
          <div style={{ maxWidth: '780px', margin: '0 auto' }}>
            <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: 'var(--radius-lg)', padding: '1.35rem 1.6rem', marginBottom: '1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ maxWidth: '460px' }}>
                <div style={{ fontWeight: 700, color: 'var(--brand-navy-900)', fontSize: '1.05rem', marginBottom: '0.25rem' }}>
                  Sign In to Open Your Patient Dashboard
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  View your private assessments, 3–6 month follow-up reminders, free photo retakes, and remaining 5-pack screening credits.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn-primary" onClick={() => openLoginModal({ view: 'signin' })}>
                  Log In
                </button>
                <button type="button" className="btn-secondary" onClick={() => openLoginModal({ view: 'signup' })}>
                  Create Account
                </button>
              </div>
            </div>

            {/* Public Status-Only Request ID Lookup */}
            <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', padding: 'clamp(1.25rem, 3vw, 2rem)', boxShadow: 'var(--shadow-md)', marginBottom: '2rem' }}>
              <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  id="portal-req-id"
                  className="form-input"
                  aria-label="Request ID"
                  placeholder="Enter Request ID (e.g. ST-9482)"
                  required
                  value={reqInput}
                  onChange={(e) => setReqInput(e.target.value)}
                  style={{ flex: '1 1 200px', minWidth: 0, fontWeight: 700, textTransform: 'uppercase', fontFamily: 'monospace' }}
                />
                <button type="submit" className="btn-primary" style={{ padding: '0.75rem 1.75rem', flexShrink: 0 }}>
                  Check Status
                </button>
              </form>
              {lookupError && (
                <p role="alert" style={{ marginTop: '0.85rem', marginBottom: 0, fontSize: '0.85rem', color: '#B91C1C', fontWeight: 600 }}>
                  {lookupError}
                </p>
              )}
            </div>

            {record && (
              <div id="portal-result-card" style={{ background: '#FFFFFF', border: '1px solid var(--border-clinical)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-lg)' }}>
                <div style={{ background: 'linear-gradient(135deg, var(--brand-navy-900) 0%, var(--brand-navy-800) 100%)', color: '#FFFFFF', padding: '1.5rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--brand-teal-400)', fontWeight: 700 }}>
                      Submission Status
                    </span>
                    <h2 style={{ fontSize: '1.5rem', color: '#FFFFFF', margin: '0.25rem 0' }} id="display-case-id">
                      Request #{record.id}
                    </h2>
                    <small style={{ color: '#CBD5E1' }}>Submission Date: {record.date || 'Submitted Recently'} · 256-Bit Encrypted</small>
                  </div>
                  <span
                    className={record.status === 'Reviewed' ? 'status-badge reviewed' : 'status-badge pending'}
                    style={{ fontSize: '0.875rem', padding: '0.4rem 1rem' }}
                    id="display-status-badge"
                  >
                    {record.status}
                  </span>
                </div>

                <div style={{ padding: '2rem' }}>
                  <div style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--brand-teal-600)', marginBottom: '0.75rem' }}>
                    {record.triageCategory}
                  </div>
                  <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1.15rem', fontSize: '0.92rem', color: 'var(--text-primary)', lineHeight: 1.65, marginBottom: '1.25rem' }}>
                    {record.notes}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <button type="button" className="btn-primary" onClick={() => openLoginModal({ view: 'signin' })}>
                      Sign In to View Full Assessment
                    </button>
                    <Link to="/contact" className="btn-ghost" style={{ color: 'var(--brand-teal-600)' }}>
                      Need help? Contact support →
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* FORCED FIRST-TIME PASSWORD SETUP MODAL */}
      {forcePasswordGate && (
        <div
          className="modal-overlay open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="force-pwd-title"
          style={{ zIndex: 1200 }}
        >
          <div className="modal-content-card" style={{ maxWidth: '440px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.74rem', fontWeight: 700, color: '#0F766E', background: '#F0FDFA', border: '1px solid #99F6E4', borderRadius: '999px', padding: '0.2rem 0.65rem', marginBottom: '0.75rem' }}>
              First-Time Security Setup
            </div>
            <h3 id="force-pwd-title" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand-navy-900)', margin: '0 0 0.4rem' }}>
              Set Your Account Password
            </h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: '0 0 1.2rem', lineHeight: 1.55 }}>
              Welcome, <strong>{user?.email}</strong>! Before opening your private Patient Dashboard, please choose a personal password (at least 8 characters) to use every time you log in.
            </p>

            {pwdError && (
              <p role="alert" style={{ color: '#DC2626', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', padding: '0.6rem 0.8rem', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.85rem' }}>
                {pwdError}
              </p>
            )}

            <form onSubmit={handleForcedPasswordSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="setup-new-pwd">New Password (min 8 characters)</label>
                <input
                  id="setup-new-pwd"
                  type="password"
                  className="form-input"
                  required
                  minLength={8}
                  disabled={pwdBusy}
                  autoComplete="new-password"
                  placeholder="Enter a strong password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="setup-confirm-pwd">Confirm New Password</label>
                <input
                  id="setup-confirm-pwd"
                  type="password"
                  className="form-input"
                  required
                  minLength={8}
                  disabled={pwdBusy}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                />
              </div>

              {pwdBusy && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    marginBottom: '0.85rem',
                    padding: '0.6rem 0.85rem',
                    borderRadius: '8px',
                    background: '#F0F9FF',
                    border: '1px solid #BAE6FD',
                    color: '#0369A1',
                    fontSize: '0.82rem',
                    fontWeight: 600
                  }}
                >
                  <InlineSpinner size={15} color="#0284C7" />
                  <span>Saving your password and unlocking your dashboard...</span>
                </div>
              )}

              <button
                type="submit"
                disabled={pwdBusy || newPassword.length < 8 || confirmNewPassword.length < 8}
                className="btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
              >
                {pwdBusy && <InlineSpinner size={15} color="#FFFFFF" />}
                <span>{pwdBusy ? 'Saving Password...' : 'Save Password & Open Dashboard'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Minimal Portal Footer */}
      <footer style={{ borderTop: '1px solid #D6E6EE', background: '#FFFFFF', padding: '1rem 1.25rem' }}>
        <div style={{ maxWidth: '1160px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.8rem', color: '#64748B' }}>
          <span>© 2026 Skin Triage, LLC · HIPAA-Aligned Encrypted Patient Portal</span>
          <Link to="/" style={{ color: '#006890', fontWeight: 600, textDecoration: 'none' }}>
            ← Skin Triage Home
          </Link>
        </div>
      </footer>
    </div>
  );
};
