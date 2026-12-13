import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ProviderBodyMapViewer } from '../components/provider/ProviderBodyMapViewer';
import {
  ProviderProfileTab,
  type ClinicalTemplate
} from '../components/provider/ProviderProfileTab';
import { ProviderCompanyView } from '../components/provider/ProviderCompanyView';
import '../styles/admin.css';

interface ProviderQueueItem {
  id: string;
  trackingId: string;
  parentSubmissionId: string | null;
  parentTrackingId: string | null;
  isRetake: boolean;
  status: string;
  assessment: 'suspicious' | 'not_suspicious' | 'retake' | null;
  triageCategory: string | null;
  assessmentTemplateTitle?: string | null;
  assessmentNextStep?: string | null;
  clinicalNotes: string | null;
  followupMonths: number | null;
  followupDueAt: string | null;
  consumerDecision: string | null;
  consumerDecisionAt: string | null;
  consumerDecisionNotes: string | null;
  consumerViewedAt: string | null;
  contactStatus: string;
  gender: string | null;
  ageGroup: string | null;
  sunExposure?: string | null;
  sunburns?: string | null;
  lesionLocation: string | null;
  lesionView?: 'front' | 'back' | null;
  lesionX?: number | null;
  lesionY?: number | null;
  spotDuration: string | null;
  spotChanged: string | null;
  zipPrefix: string | null;
  photoCount: number;
  assignedDermId: string | null;
  assignedDermName?: string | null;
  reviewedAt: string | null;
  createdAt: string;
  elapsedLabel?: string;
  isOverdue?: boolean;
}

interface ProviderCaseDetail {
  submission: {
    id: string;
    trackingId: string;
    parentTrackingId: string | null;
    isRetake: boolean;
    status: string;
    assessment: 'suspicious' | 'not_suspicious' | 'retake' | null;
    triageCategory: string | null;
    assessmentTemplateId?: string | null;
    assessmentTemplateVersion?: number | null;
    assessmentTemplateTitle?: string | null;
    assessmentNextStep?: string | null;
    clinicalNotes: string | null;
    followupMonths: number | null;
    followupDueAt: string | null;
    consumerDecision: string | null;
    consumerDecisionAt: string | null;
    consumerDecisionNotes: string | null;
    consumerViewedAt: string | null;
    contactStatus: string;
    gender: string | null;
    ageGroup: string | null;
    sunExposure: string | null;
    sunburns: string | null;
    spotDuration: string | null;
    spotChanged: string | null;
    lesionLocation: string | null;
    lesionView?: 'front' | 'back' | null;
    lesionX?: number | null;
    lesionY?: number | null;
    skinType: string | null;
    moleCount: string | null;
    tanningBedUse: string | null;
    medicalHistory: Record<string, boolean>;
    genderPref: string | null;
    zipPrefix: string | null;
    assignedDermId: string | null;
    reviewedAt: string | null;
    createdAt: string;
    officeNotice?: string;
  };
  patientPii: {
    firstName: string;
    lastName: string;
    dob: string;
    email: string;
    phone: string;
    zip: string;
  } | null;
  photoBlobIds: string[];
  priorHistory: Array<{
    trackingId: string;
    createdAt: string;
    status: string;
    assessment: string | null;
    clinicalNotes: string | null;
    lesionLocation: string | null;
    isRetake: boolean;
    photoBlobIds: string[];
  }>;
}

type QueueFilter = 'pending' | 'retake' | 'reviewed' | 'unreachable' | 'all' | 'profile';

const FALLBACK_TEMPLATES: ClinicalTemplate[] = [
  {
    id: 'tpl_suspicious_standard',
    category: 'suspicious',
    title: 'Suspicious — Recommend in-person dermatology visit',
    nextStep: 'Schedule an in-person evaluation with a dermatologist'
  },
  {
    id: 'tpl_suspicious_prompt',
    category: 'suspicious',
    title: 'Suspicious — Recommend prompt in-person visit (within days)',
    nextStep: 'Please be evaluated in person as soon as possible'
  },
  {
    id: 'tpl_not_suspicious',
    category: 'not_suspicious',
    title: 'Not Suspicious at This Time — Monitor for changes',
    nextStep: 'Keep an eye on this spot and return for your 3–6 month follow-up'
  }
];

function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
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

function calcElapsedSla(createdAt: string): { label: string; overdue: boolean } {
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return { label: 'New', overdue: false };
  const hours = Math.max(0, Math.floor((Date.now() - created) / (1000 * 60 * 60)));
  if (hours < 24) return { label: `${hours}h ago`, overdue: false };
  const days = Math.floor(hours / 24);
  return { label: `${days}d ${hours % 24}h ago`, overdue: days >= 2 };
}

function decisionLabel(decision?: string | null): string {
  if (decision === 'booked_provider') return 'Booking with assigned provider';
  if (decision === 'own_provider') return 'Taking assessment to own provider (Proof on File)';
  if (decision === 'followup_scheduled') return 'Confirmed 3–6 month follow-up';
  if (decision === 'viewed_resources') return 'Viewed /about assistance locations';
  return 'Not recorded yet';
}

export const ProviderPortalPage: React.FC = () => {
  const navigate = useNavigate();
  const signingOutRef = useRef(false);
  const {
    user,
    accessToken,
    role,
    loading,
    mustChangePassword,
    openLoginModal,
    signOut,
    completeFirstTimePassword
  } = useAuth();

  // Forced password change state
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdErr, setPwdErr] = useState('');

  // Top-level workspace switcher: Reviewer View vs Company View
  const [workspaceMode, setWorkspaceMode] = useState<'reviewer' | 'company'>('reviewer');

  // Queue & Case Detail state
  const [filter, setFilter] = useState<QueueFilter>('pending');
  const [queue, setQueue] = useState<ProviderQueueItem[]>([]);
  const [impressionTemplates, setImpressionTemplates] = useState<ClinicalTemplate[]>(FALLBACK_TEMPLATES);
  const [templateVersion, setTemplateVersion] = useState<number>(1);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState('');
  const [selectedTrackingId, setSelectedTrackingId] = useState<string>('');
  const [caseDetail, setCaseDetail] = useState<ProviderCaseDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  // In-memory session caches (cleared on sign-out & unmount — zero disk storage for HIPAA safety)
  const caseCacheRef = useRef<Map<string, ProviderCaseDetail>>(new Map());
  const blobCacheRef = useRef<Map<string, string>>(new Map());

  // Assessment form state (Versioned Clinical Impression Templates + 3–6 mo Follow-up + Free Retake)
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [selectedAssessment, setSelectedAssessment] = useState<
    'suspicious' | 'not_suspicious' | 'retake' | ''
  >('');
  const [followupMonths, setFollowupMonths] = useState<3 | 4 | 5 | 6>(3);
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [contactBusy, setContactBusy] = useState(false);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [assessInlineFeedback, setAssessInlineFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const isAuthorizedRole = role === 'dermatologist' || role === 'practice_admin' || role === 'admin';

  useEffect(() => {
    document.title = 'Provider Assessment Portal — Skin Triage';
  }, []);

  // Automatically open the unified Home Log In modal on Health Professionals tab if signed out
  useEffect(() => {
    if (!loading && !user && !signingOutRef.current) {
      openLoginModal({ tab: 'provider', view: 'signin' });
    }
  }, [loading, user, openLoginModal]);

  const clearSessionCaches = useCallback(() => {
    caseCacheRef.current.clear();
    blobCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
    blobCacheRef.current.clear();
    setBlobUrls({});
  }, []);

  useEffect(() => {
    return () => {
      blobCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      blobCacheRef.current.clear();
      caseCacheRef.current.clear();
    };
  }, []);

  const handleSignOut = async () => {
    signingOutRef.current = true;
    clearSessionCaches();
    await signOut();
    navigate('/', { replace: true });
  };

  const showBannerToast = (tone: 'ok' | 'err', text: string) => {
    setToast({ tone, text });
    window.setTimeout(() => setToast(null), 5000);
  };

  const loadQueue = useCallback(async () => {
    if (!accessToken || !isAuthorizedRole) return;
    setQueueLoading(true);
    setQueueError('');
    try {
      const resp = await fetch('/api/provider/queue', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setQueueError(data.error || 'Unable to load review queue.');
      } else {
        setQueue(Array.isArray(data.items) ? data.items : []);
        if (Array.isArray(data.provider?.impressionTemplates) && data.provider.impressionTemplates.length > 0) {
          setImpressionTemplates(data.provider.impressionTemplates as ClinicalTemplate[]);
        }
        if (typeof data.provider?.templateVersion === 'number') {
          setTemplateVersion(data.provider.templateVersion);
        }
      }
    } catch {
      setQueueError('Network error loading clinical queue.');
    } finally {
      setQueueLoading(false);
    }
  }, [accessToken, isAuthorizedRole]);

  useEffect(() => {
    if (accessToken && isAuthorizedRole && !mustChangePassword) {
      void loadQueue();
    }
  }, [accessToken, isAuthorizedRole, mustChangePassword, loadQueue]);

  const filteredQueue = useMemo(() => {
    return queue.filter((item) => {
      if (filter === 'pending') return item.status === 'pending' || item.status === 'in_review';
      if (filter === 'retake') return item.status === 'do_over' || item.assessment === 'retake';
      if (filter === 'reviewed') return item.status === 'reviewed';
      if (filter === 'unreachable') {
        return (
          item.contactStatus === 'unreachable_certified_letter' ||
          (item.status === 'reviewed' && !item.consumerViewedAt)
        );
      }
      return true;
    });
  }, [queue, filter]);

  useEffect(() => {
    if (filteredQueue.length > 0 && !filteredQueue.some((i) => i.trackingId === selectedTrackingId)) {
      setSelectedTrackingId(filteredQueue[0].trackingId);
    } else if (filteredQueue.length === 0) {
      setSelectedTrackingId('');
      setCaseDetail(null);
    }
  }, [filteredQueue, selectedTrackingId]);

  // Fetch case detail (with decrypted PII) + progressively stream photo blobs without blocking the panel
  useEffect(() => {
    if (!accessToken || !selectedTrackingId || !isAuthorizedRole || mustChangePassword) return;
    let cancelled = false;

    const applyCaseToForm = (detail: ProviderCaseDetail) => {
      setCaseDetail(detail);
      setAssessInlineFeedback(null);
      setSelectedAssessment(detail.submission?.assessment || '');
      setSelectedTemplateId(detail.submission?.assessmentTemplateId || '');
      setFollowupMonths(
        [3, 4, 5, 6].includes(Number(detail.submission?.followupMonths))
          ? (detail.submission.followupMonths as 3 | 4 | 5 | 6)
          : 3
      );
      setClinicalNotes(detail.submission?.clinicalNotes || '');
    };

    const loadBlobsProgressively = (detail: ProviderCaseDetail) => {
      const currentIds = Array.isArray(detail.photoBlobIds) ? detail.photoBlobIds : [];
      const priorIds = (detail.priorHistory || []).flatMap((h) => h.photoBlobIds || []);
      const orderedIds = Array.from(new Set<string>([...currentIds, ...priorIds]));

      // Hydrate any already-cached blobs instantly
      const alreadyCached: Record<string, string> = {};
      const toFetch: string[] = [];
      for (const bid of orderedIds) {
        const hit = blobCacheRef.current.get(bid);
        if (hit) {
          alreadyCached[bid] = hit;
        } else {
          toFetch.push(bid);
        }
      }
      if (Object.keys(alreadyCached).length > 0) {
        setBlobUrls((prev) => ({ ...prev, ...alreadyCached }));
      }

      // Fetch missing blobs in parallel, rendering each photo the millisecond it finishes
      toFetch.forEach((blobId) => {
        void (async () => {
          try {
            const bRes = await fetch(`/api/provider/blob/${encodeURIComponent(blobId)}`, {
              headers: { Authorization: `Bearer ${accessToken}` }
            });
            if (!bRes.ok || cancelled) return;
            const blob = await bRes.blob();
            if (cancelled) return;
            const objUrl = URL.createObjectURL(blob);
            blobCacheRef.current.set(blobId, objUrl);
            setBlobUrls((prev) => ({ ...prev, [blobId]: objUrl }));
          } catch {
            // ignore individual failed blob cleanly
          }
        })();
      });
    };

    (async () => {
      const cachedCase = caseCacheRef.current.get(selectedTrackingId);
      if (cachedCase) {
        applyCaseToForm(cachedCase);
        setDetailLoading(false);
        loadBlobsProgressively(cachedCase);
        return;
      }

      setDetailLoading(true);
      try {
        const resp = await fetch(`/api/provider/case/${encodeURIComponent(selectedTrackingId)}`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        const data = await resp.json();
        if (cancelled) return;
        if (!resp.ok || !data.ok) {
          setCaseDetail(null);
          return;
        }
        const detail = data as ProviderCaseDetail;
        caseCacheRef.current.set(selectedTrackingId, detail);
        applyCaseToForm(detail);
        // Unlock the patient panel IMMEDIATELY — photos stream into each tile progressively!
        setDetailLoading(false);
        loadBlobsProgressively(detail);
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [accessToken, selectedTrackingId, isAuthorizedRole, mustChangePassword]);

  const handleForcedPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr('');
    if (newPwd.length < 8) {
      setPwdErr('Password must be at least 8 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdErr('Passwords do not match.');
      return;
    }
    setPwdBusy(true);
    const res = await completeFirstTimePassword(newPwd);
    setPwdBusy(false);
    if (!res.ok) {
      setPwdErr(res.error || 'Unable to save password.');
    } else {
      setNewPwd('');
      setConfirmPwd('');
    }
  };

  const submitAssessmentPayload = async (
    assessmentChoice: 'suspicious' | 'not_suspicious' | 'retake',
    template?: ClinicalTemplate | null
  ) => {
    if (!accessToken || !caseDetail) return;
    setSubmitting(true);
    try {
      const resp = await fetch('/api/provider/assess', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          trackingId: caseDetail.submission.trackingId,
          assessment: assessmentChoice,
          templateId: template?.id || undefined,
          templateTitle: template?.title || undefined,
          templateNextStep: template?.nextStep || undefined,
          templateVersion: template ? templateVersion : undefined,
          followupMonths: assessmentChoice === 'not_suspicious' ? followupMonths : undefined,
          clinicalNotes
        })
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        const errMsg = data.error || 'Failed to save assessment.';
        showBannerToast('err', errMsg);
        setAssessInlineFeedback({ tone: 'err', text: errMsg });
      } else {
        const emailNote = data.emailNotification?.sent
          ? 'HIPAA-safe notification email sent to consumer.'
          : 'Updated on the Patient Dashboard.';
        const okMsg = `✓ Review completed for #${caseDetail.submission.trackingId}. ${emailNote}`;
        showBannerToast('ok', okMsg);
        setAssessInlineFeedback({ tone: 'ok', text: okMsg });
        caseCacheRef.current.delete(caseDetail.submission.trackingId);
        await loadQueue();
      }
    } catch {
      showBannerToast('err', 'Network error saving assessment.');
      setAssessInlineFeedback({ tone: 'err', text: 'Network error saving assessment.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssessment) return;
    const matchedTemplate =
      impressionTemplates.find((t) => t.id === selectedTemplateId) || null;
    await submitAssessmentPayload(selectedAssessment, matchedTemplate);
  };

  const handleContactStatus = async (
    trackingId: string,
    contactStatus: 'pending' | 'reached' | 'unreachable_certified_letter'
  ) => {
    if (!accessToken) return;
    setContactBusy(true);
    try {
      const resp = await fetch('/api/provider/contact-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ trackingId, contactStatus })
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        showBannerToast(
          'ok',
          contactStatus === 'unreachable_certified_letter'
            ? `Case #${trackingId} flagged Unreachable — Certified Letter required.`
            : `Updated contact status for #${trackingId}.`
        );
        caseCacheRef.current.delete(trackingId);
        await loadQueue();
        if (caseDetail && caseDetail.submission.trackingId === trackingId) {
          const updatedDetail: ProviderCaseDetail = {
            ...caseDetail,
            submission: { ...caseDetail.submission, contactStatus }
          };
          caseCacheRef.current.set(trackingId, updatedDetail);
          setCaseDetail(updatedDetail);
        }
      }
    } finally {
      setContactBusy(false);
    }
  };

  // KPIs
  const pendingCount = queue.filter((q) => q.status === 'pending' || q.status === 'in_review').length;
  const retakeCount = queue.filter((q) => q.status === 'do_over' || q.assessment === 'retake').length;
  const reviewedCount = queue.filter((q) => q.status === 'reviewed').length;
  const unreachableCount = queue.filter(
    (q) => q.contactStatus === 'unreachable_certified_letter' || (q.status === 'reviewed' && !q.consumerViewedAt)
  ).length;

  // 1. Auth Loading / Role Verification Gate (prevents false "Access Required" flash while fetching role)
  if (loading || (user && !role)) {
    return (
      <div className="admin-body">
        <div className="adm-center-screen">
          <div className="adm-loading-state" role="status" aria-live="polite">
            <span className="adm-spinner adm-spinner-lg" aria-hidden="true" />
            <div style={{ color: 'var(--adm-navy)', fontWeight: 700, fontSize: '0.96rem' }}>
              Loading Dermatologist Dashboard...
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-body">
        <div className="adm-center-screen">
          <div className="adm-auth-card" style={{ textAlign: 'center' }}>
            <img src="/assets/logo.png" alt="Skin Triage" style={{ height: '46px', margin: '0 auto 0.65rem', display: 'block' }} />
            <h1 style={{ fontSize: '1.35rem', color: 'var(--adm-navy)', margin: '0 0 0.35rem' }}>
              Health Professionals Sign In
            </h1>
            <p style={{ fontSize: '0.86rem', color: '#64748B', margin: '0 0 1.25rem', lineHeight: 1.55 }}>
              Sign in with your Health Professional credentials using the Skin Triage Log In dialog to open your review queue, profile, and practice dashboard.
            </p>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => openLoginModal({ tab: 'provider', view: 'signin' })}
            >
              Open Health Professionals Log In
            </button>
            <div style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.82rem', color: '#64748B' }}>
              <Link to="/" style={{ color: '#006890', fontWeight: 600 }}>← Return to Skin Triage Home</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Role Check Gate (Regular patients cannot access clinical provider portal)
  if (!isAuthorizedRole) {
    return (
      <div className="admin-body">
        <div className="adm-center-screen">
          <div className="adm-auth-card" style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: '1.3rem', color: '#B91C1C', margin: '0 0 0.5rem' }}>
              Provider Access Required
            </h1>
            <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.55, marginBottom: '1.25rem' }}>
              You are signed in as <strong>{user.email}</strong> ({role || 'patient'}). Only approved reviewing clinicians and administrators can open the Provider Assessment Portal.
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <Link to="/my-screenings" className="btn-primary">Go to Patient Dashboard</Link>
              <button type="button" className="btn-secondary" onClick={() => void handleSignOut()}>Sign Out</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Forced First-Time Password Change Gate for newly onboarded clinicians
  if (mustChangePassword) {
    return (
      <div className="admin-body">
        <div className="adm-center-screen">
          <div className="adm-auth-card">
            <h1 style={{ fontSize: '1.3rem', color: 'var(--adm-navy)', margin: '0 0 0.35rem' }}>
              Set Your Clinician Password
            </h1>
            <p style={{ fontSize: '0.84rem', color: '#64748B', marginBottom: '1.1rem' }}>
              First-time sign-in detected for <strong>{user.email}</strong>. Please choose a permanent password (min 8 characters) before accessing encrypted patient cases.
            </p>
            {pwdErr && (
              <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '0.6rem 0.8rem', borderRadius: '8px', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.85rem' }}>
                {pwdErr}
              </div>
            )}
            <form onSubmit={handleForcedPasswordSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="prov-new-pwd">New Password</label>
                <input id="prov-new-pwd" type="password" className="form-input" required minLength={8} disabled={pwdBusy} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prov-confirm-pwd">Confirm Password</label>
                <input id="prov-confirm-pwd" type="password" className="form-input" required minLength={8} disabled={pwdBusy} value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} />
              </div>
              <button type="submit" disabled={pwdBusy} className="btn-primary" style={{ width: '100%', justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                {pwdBusy && <span className="adm-spinner adm-spinner-sm adm-spinner-btn" aria-hidden="true" />}
                <span>{pwdBusy ? 'Saving Password...' : 'Save Password & Enter Portal'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-body" style={{ minHeight: '100vh' }}>
      {/* Clean Topbar matching executive portal layout */}
      <header className="adm-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <Link to="/" title="Skin Triage Home" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
            <img src="/assets/logo-mark.png" alt="Skin Triage" style={{ height: '28px', width: 'auto' }} />
          </Link>
          <h1 style={{ fontWeight: 800, fontSize: '1.2rem', color: '#003858', margin: 0, letterSpacing: '-0.01em' }}>
            {workspaceMode === 'company' ? 'Company Management' : 'Dermatologist Dashboard'}
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          {workspaceMode === 'reviewer' ? (
            <button
              type="button"
              className="adm-btn adm-btn-outline"
              onClick={() => setWorkspaceMode('company')}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
                <path d="M9 22v-4h6v4" />
                <path d="M8 6h.01" /><path d="M16 6h.01" /><path d="M12 6h.01" />
                <path d="M12 10h.01" /><path d="M12 14h.01" /><path d="M16 10h.01" />
                <path d="M16 14h.01" /><path d="M8 10h.01" /><path d="M8 14h.01" />
              </svg>
              Company
            </button>
          ) : (
            <button
              type="button"
              className="adm-btn adm-btn-primary"
              onClick={() => {
                setWorkspaceMode('reviewer');
                void loadQueue();
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
                <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
                <circle cx="20" cy="10" r="2" />
              </svg>
              Reviewer View
            </button>
          )}
          {role === 'admin' && (
            <Link to="/admin" className="adm-btn adm-btn-outline">Admin</Link>
          )}
          <button type="button" className="adm-btn adm-btn-outline" onClick={() => void handleSignOut()}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Sign Out
          </button>
        </div>
      </header>

      <main className="adm-main">
        {workspaceMode === 'company' ? (
          <ProviderCompanyView
            accessToken={accessToken}
            onDataChanged={() => void loadQueue()}
            onSelectCaseInReviewer={(trackingId) => {
              setWorkspaceMode('reviewer');
              setFilter('all');
              setSelectedTrackingId(trackingId);
            }}
          />
        ) : (
          <>
        {/* KPI Cards */}
        <div className="adm-kpi-grid" style={{ marginBottom: '1.25rem' }}>
          <div className="adm-card">
            <div className="adm-kpi-label">Pending Clinical Review</div>
            <div className="adm-kpi-value" style={{ color: pendingCount > 0 ? '#D97706' : undefined }}>{pendingCount}</div>
          </div>
          <div className="adm-card">
            <div className="adm-kpi-label">Awaiting Re-upload (Free)</div>
            <div className="adm-kpi-value" style={{ color: retakeCount > 0 ? '#D97706' : undefined }}>{retakeCount}</div>
          </div>
          <div className="adm-card">
            <div className="adm-kpi-label">Assessments Completed</div>
            <div className="adm-kpi-value" style={{ color: reviewedCount > 0 ? '#16A34A' : undefined }}>{reviewedCount}</div>
          </div>
          <div className="adm-card">
            <div className="adm-kpi-label">Unviewed / Certified Letter Alerts</div>
            <div className="adm-kpi-value" style={{ color: unreachableCount > 0 ? '#DC2626' : undefined }}>
              {unreachableCount}
            </div>
          </div>
        </div>

        {/* Queue Filter & Profile Tabs + Subtle Refresh */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div className="adm-tabs-list" style={{ marginBottom: 0 }}>
            {(
              [
                ['pending', `Pending Review (${pendingCount})`],
                ['retake', `Awaiting Re-upload (${retakeCount})`],
                ['reviewed', `Reviewed (${reviewedCount})`],
                ['unreachable', `Unviewed / Certified Letter (${unreachableCount})`],
                ['all', `All Cases (${queue.length})`],
                ['profile', '⚙ Profile & Templates']
              ] as Array<[QueueFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`adm-tab-btn ${filter === key ? 'active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {filter !== 'profile' && (
            <button
              type="button"
              className="adm-btn adm-btn-outline adm-btn-sm"
              disabled={queueLoading}
              onClick={() => {
                caseCacheRef.current.clear();
                void loadQueue();
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              {queueLoading ? (
                <>
                  <span className="adm-spinner adm-spinner-sm" aria-hidden="true" />
                  <span>Refreshing...</span>
                </>
              ) : (
                '↻ Refresh'
              )}
            </button>
          )}
        </div>

        {filter === 'profile' ? (
          <ProviderProfileTab
            accessToken={accessToken}
            onProfileUpdated={() => void loadQueue()}
          />
        ) : (
          <>
        {queueError && (
          <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '0.8rem 1rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.86rem' }}>
            {queueError}
          </div>
        )}

        {/* Split Clinical Workspace */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(270px, 340px) minmax(0, 1fr)', gap: '1.25rem', alignItems: 'start' }}>
          {/* Left Queue Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {queueLoading && queue.length === 0 ? (
              <div className="adm-card" style={{ padding: '1.75rem 1.25rem' }} role="status" aria-live="polite">
                <div className="adm-loading-state">
                  <span className="adm-spinner" aria-hidden="true" />
                  <div style={{ color: '#003858', fontWeight: 700, fontSize: '0.86rem' }}>
                    Loading clinical cases...
                  </div>
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <div className="adm-skeleton-bar" style={{ width: '75%' }} />
                    <div className="adm-skeleton-bar" style={{ width: '100%' }} />
                    <div className="adm-skeleton-bar" style={{ width: '60%' }} />
                  </div>
                </div>
              </div>
            ) : filteredQueue.length === 0 ? (
              <div className="adm-card" style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B', fontSize: '0.88rem' }}>
                No submissions in this queue filter.
              </div>
            ) : (
              filteredQueue.map((item) => {
                const fallbackSla = calcElapsedSla(item.createdAt);
                const slaLabel = item.elapsedLabel || fallbackSla.label;
                const isOverdue =
                  typeof item.isOverdue === 'boolean'
                    ? item.isOverdue
                    : fallbackSla.overdue && item.status !== 'reviewed';
                const selected = item.trackingId === selectedTrackingId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedTrackingId(item.trackingId)}
                    style={{
                      textAlign: 'left',
                      width: '100%',
                      padding: '0.95rem 1rem',
                      borderRadius: '10px',
                      border: selected ? '2px solid #006890' : '1px solid #E2E8F0',
                      background: selected ? '#F0F9FF' : '#FFFFFF',
                      cursor: 'pointer',
                      boxShadow: selected ? '0 4px 12px rgba(0,56,88,0.08)' : 'none'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', marginBottom: '0.3rem' }}>
                      <strong style={{ fontFamily: 'monospace', fontSize: '0.95rem', color: '#003858' }}>
                        Case #{item.trackingId}
                      </strong>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: isOverdue ? '#DC2626' : '#64748B' }}>
                        {slaLabel}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.35rem' }}>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.15rem 0.5rem',
                          borderRadius: '999px',
                          background:
                            item.assessment === 'suspicious'
                              ? '#FEF2F2'
                              : item.assessment === 'not_suspicious'
                                ? '#ECFDF5'
                                : item.status === 'do_over'
                                  ? '#FFFBEB'
                                  : '#EFF6FF',
                          color:
                            item.assessment === 'suspicious'
                              ? '#B91C1C'
                              : item.assessment === 'not_suspicious'
                                ? '#047857'
                                : item.status === 'do_over'
                                  ? '#B45309'
                                  : '#1D4ED8'
                        }}
                      >
                        {item.assessment === 'suspicious'
                          ? 'Suspicious'
                          : item.assessment === 'not_suspicious'
                            ? `Not Suspicious (${item.followupMonths || 3} mo)`
                            : item.status === 'do_over'
                              ? 'Awaiting Re-upload'
                              : 'Pending'}
                      </span>

                      {isOverdue && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#EF4444', color: '#FFFFFF' }}>
                          ⚠ Overdue
                        </span>
                      )}

                      {item.isRetake && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#F0FDFA', color: '#0F766E' }}>
                          Free Retake
                        </span>
                      )}
                      {item.parentTrackingId && !item.isRetake && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#EEF2FF', color: '#4338CA' }}>
                          Follow-Up
                        </span>
                      )}
                      {item.contactStatus === 'unreachable_certified_letter' && (
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#FEF2F2', color: '#B91C1C' }}>
                          Certified Letter Needed
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.75rem', color: '#64748B', lineHeight: 1.45 }}>
                      <div>
                        {item.gender ? `Gender: ${item.gender}` : 'Gender n/a'} · {item.ageGroup || 'Age n/a'} · {item.photoCount} photo{item.photoCount === 1 ? '' : 's'}
                      </div>
                      {(item.sunExposure || item.sunburns) && (
                        <div>
                          Sun: {item.sunExposure || '—'} · Sunburns: {item.sunburns || '—'}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Clinical Case Evaluation Panel */}
          <div>
            {detailLoading ? (
              <div className="adm-card" style={{ padding: '2.25rem 1.75rem' }} role="status" aria-live="polite">
                <div className="adm-loading-state" style={{ marginBottom: '1.5rem' }}>
                  <span className="adm-spinner adm-spinner-lg" aria-hidden="true" />
                  <div style={{ color: '#003858', fontWeight: 700, fontSize: '0.96rem' }}>
                    Decrypting patient identity &amp; skin photos securely...
                  </div>
                  <div style={{ color: '#64748B', fontSize: '0.8rem' }}>
                    Retrieving HIPAA-encrypted case records and high-resolution images
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', maxWidth: '560px', margin: '0 auto' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.65rem' }}>
                    <div className="adm-skeleton-bar" style={{ height: '10px' }} />
                    <div className="adm-skeleton-bar" style={{ height: '10px' }} />
                    <div className="adm-skeleton-bar" style={{ height: '10px' }} />
                    <div className="adm-skeleton-bar" style={{ height: '10px' }} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginTop: '0.35rem' }}>
                    <div className="adm-skeleton-tile" style={{ height: '110px' }} />
                    <div className="adm-skeleton-tile" style={{ height: '110px' }} />
                    <div className="adm-skeleton-tile" style={{ height: '110px' }} />
                  </div>
                </div>
              </div>
            ) : !caseDetail ? (
              <div className="adm-card" style={{ padding: '2.5rem', textAlign: 'center', color: '#64748B' }}>
                Select a case from the queue on the left to inspect encrypted photos, patient contact details, and submit an assessment.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                {/* 1. Decrypted TrueVault Patient Identity Strip */}
                <div className="adm-card" style={{ padding: '1.25rem 1.4rem', borderLeft: '4px solid #18B0B0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.8rem' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#0F766E' }}>
                        HIPAA-Encrypted Patient Identity · Case #{caseDetail.submission.trackingId}
                      </div>
                      <h2 style={{ fontSize: '1.25rem', color: '#003858', margin: '0.15rem 0 0' }}>
                        {caseDetail.patientPii && (caseDetail.patientPii.firstName || caseDetail.patientPii.lastName)
                          ? `${caseDetail.patientPii.firstName} ${caseDetail.patientPii.lastName}`.trim()
                          : 'Patient Name Not Provided'}
                      </h2>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                      Submitted {formatDateTime(caseDetail.submission.createdAt)}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', fontSize: '0.84rem' }}>
                    <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>DOB</strong>{caseDetail.patientPii?.dob || '—'}</div>
                    <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Email</strong>{caseDetail.patientPii?.email || '—'}</div>
                    <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Phone</strong>{caseDetail.patientPii?.phone || '—'}</div>
                    <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>ZIP Code</strong>{caseDetail.patientPii?.zip || caseDetail.submission.zipPrefix || '—'}</div>
                  </div>
                  {caseDetail.submission.officeNotice && (
                    <div style={{ marginTop: '0.8rem', paddingTop: '0.65rem', borderTop: '1px solid #E2E8F0', fontSize: '0.8rem', color: '#475569' }}>
                      🏥 <strong>Office Routing Policy:</strong> {caseDetail.submission.officeNotice}
                    </div>
                  )}
                </div>

                {/* 2. Encrypted Skin Photos + Side-by-Side Prior History Comparison */}
                <div className="adm-card" style={{ padding: '1.25rem 1.4rem' }}>
                  <h3 style={{ fontSize: '0.96rem', color: '#003858', margin: '0 0 0.75rem' }}>
                    Current Submission Photos ({caseDetail.photoBlobIds.length}) — Click to Zoom
                  </h3>
                  {caseDetail.photoBlobIds.length === 0 ? (
                    <div style={{ padding: '1rem', background: '#F8FAFC', borderRadius: '8px', color: '#64748B', fontSize: '0.85rem' }}>
                      No encrypted photos attached to this case.
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '0.85rem' }}>
                      {caseDetail.photoBlobIds.map((blobId, idx) => (
                        <button
                          key={blobId}
                          type="button"
                          onClick={() => blobUrls[blobId] && setLightboxUrl(blobUrls[blobId])}
                          style={{ padding: 0, border: '1px solid #CBD5E1', borderRadius: '10px', overflow: 'hidden', background: '#0F172A', cursor: 'zoom-in', height: '185px' }}
                        >
                          {blobUrls[blobId] ? (
                            <img src={blobUrls[blobId]} alt={`Lesion angle ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                          ) : (
                            <div
                              role="status"
                              aria-live="polite"
                              style={{
                                width: '100%',
                                height: '100%',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.6rem',
                                color: '#CBD5E1',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                padding: '1rem'
                              }}
                            >
                              <span className="adm-spinner adm-spinner-light" aria-hidden="true" />
                              <span>Decrypting photo {idx + 1}...</span>
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  {caseDetail.priorHistory.length > 0 && (
                    <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #E2E8F0' }}>
                      <h4 style={{ fontSize: '0.86rem', color: '#0F766E', margin: '0 0 0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Prior History for Side-by-Side Comparison ({caseDetail.priorHistory.length})
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {caseDetail.priorHistory.map((h) => (
                          <div key={h.trackingId} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.85rem 1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', marginBottom: '0.45rem' }}>
                              <strong style={{ fontFamily: 'monospace', color: '#003858' }}>
                                #{h.trackingId} {h.isRetake ? '(Free Retake)' : ''}
                              </strong>
                              <span style={{ color: '#64748B' }}>
                                {formatShortDate(h.createdAt)} · {h.assessment || h.status}
                              </span>
                            </div>
                            {h.clinicalNotes && (
                              <p style={{ fontSize: '0.8rem', color: '#475569', margin: '0 0 0.5rem' }}>{h.clinicalNotes}</p>
                            )}
                            {h.photoBlobIds.length > 0 && (
                              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                {h.photoBlobIds.map((bid) => (
                                  <button
                                    key={bid}
                                    type="button"
                                    onClick={() => blobUrls[bid] && setLightboxUrl(blobUrls[bid])}
                                    style={{ width: '96px', height: '96px', padding: 0, border: '1px solid #CBD5E1', borderRadius: '8px', overflow: 'hidden', cursor: 'zoom-in', background: '#0F172A' }}
                                  >
                                    {blobUrls[bid] ? (
                                      <img src={blobUrls[bid]} alt="Prior photo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                      <span
                                        style={{
                                          width: '100%',
                                          height: '100%',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          gap: '0.35rem',
                                          color: '#CBD5E1',
                                          fontSize: '0.7rem',
                                          fontWeight: 600
                                        }}
                                      >
                                        <span className="adm-spinner adm-spinner-sm adm-spinner-light" aria-hidden="true" />
                                        <span>Loading...</span>
                                      </span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. De-Identified Clinical Questionnaire + Visual Front/Back Body Map + Family/Medical History */}
                <div className="adm-card" style={{ padding: '1.25rem 1.4rem' }}>
                  <h3 style={{ fontSize: '0.98rem', color: '#003858', margin: '0 0 0.85rem' }}>
                    Risk Factors, Visual Lesion Map &amp; Medical History (De-Identified)
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 210px', gap: '1.25rem', alignItems: 'start' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '0.7rem', fontSize: '0.84rem' }}>
                        <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Spot Duration</strong>{caseDetail.submission.spotDuration || '—'}</div>
                        <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Changed Recently</strong>{caseDetail.submission.spotChanged || '—'}</div>
                        <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Gender / Age Group</strong>{caseDetail.submission.gender || '—'} · {caseDetail.submission.ageGroup || '—'}</div>
                        <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Sun Exposure</strong>{caseDetail.submission.sunExposure || '—'}</div>
                        <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Lifetime Sunburns</strong>{caseDetail.submission.sunburns || '—'}</div>
                        <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Skin Type</strong>{caseDetail.submission.skinType || '—'}</div>
                        <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Mole Count</strong>{caseDetail.submission.moleCount || '—'}</div>
                        <div><strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Tanning Bed Use</strong>{caseDetail.submission.tanningBedUse || '—'}</div>
                      </div>

                      <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '0.8rem' }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#475569', marginBottom: '0.45rem' }}>
                          Family &amp; Medical History
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.45rem', fontSize: '0.82rem' }}>
                          <div>Family melanoma: <strong>{caseDetail.submission.medicalHistory?.familyMelanoma ? 'Yes' : 'No'}</strong></div>
                          <div>Family other skin cancer: <strong>{caseDetail.submission.medicalHistory?.familyOther ? 'Yes' : 'No'}</strong></div>
                          <div>Personal skin cancer history: <strong>{caseDetail.submission.medicalHistory?.personalHistory ? 'Yes' : 'No'}</strong></div>
                          <div>Immunosuppressed: <strong>{caseDetail.submission.medicalHistory?.immunosuppressed ? 'Yes' : 'No'}</strong></div>
                        </div>
                      </div>
                    </div>

                    <ProviderBodyMapViewer
                      lesionLocation={caseDetail.submission.lesionLocation}
                      lesionView={caseDetail.submission.lesionView}
                      lesionX={caseDetail.submission.lesionX}
                      lesionY={caseDetail.submission.lesionY}
                      gender={caseDetail.submission.gender}
                    />
                  </div>
                </div>

                {/* 4. VERSIONED CLINICAL IMPRESSION TEMPLATES + 3–6 MONTH FOLLOW-UP + FREE RETAKE */}
                <div className="adm-card" style={{ padding: '1.35rem 1.45rem', border: '1px solid #BAE6FD' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
                    <div>
                      <h3 style={{ fontSize: '1.05rem', color: '#003858', margin: '0 0 0.2rem' }}>
                        Clinical Impression &amp; Recommended Next Step (Assessment — Not Diagnosis)
                      </h3>
                      <p style={{ fontSize: '0.8rem', color: '#64748B', margin: 0 }}>
                        Select one of your accepted Version {templateVersion} templates below. The end user sees your exact accepted wording inside their encrypted Patient Dashboard.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="adm-btn adm-btn-ghost"
                      style={{ fontSize: '0.76rem' }}
                      onClick={() => setFilter('profile')}
                    >
                      Customize Templates (v{templateVersion})
                    </button>
                  </div>

                  <form onSubmit={handleAssessSubmit}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1rem' }}>
                      {impressionTemplates.map((tpl) => {
                        const isSelected = selectedTemplateId === tpl.id && selectedAssessment === tpl.category;
                        const isSusp = tpl.category === 'suspicious';
                        return (
                          <label
                            key={tpl.id}
                            onClick={() => {
                              setSelectedTemplateId(tpl.id);
                              setSelectedAssessment(tpl.category);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              justifyContent: 'space-between',
                              gap: '0.75rem',
                              padding: '0.9rem 1rem',
                              borderRadius: '10px',
                              cursor: 'pointer',
                              border: isSelected
                                ? isSusp
                                  ? '2px solid #DC2626'
                                  : '2px solid #0D9488'
                                : '1px solid #CBD5E1',
                              background: isSelected
                                ? isSusp
                                  ? '#FEF2F2'
                                  : '#F0FDFA'
                                : '#FFFFFF'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem' }}>
                              <input
                                type="radio"
                                name="clinical-template"
                                checked={isSelected}
                                onChange={() => {
                                  setSelectedTemplateId(tpl.id);
                                  setSelectedAssessment(tpl.category);
                                }}
                                style={{ marginTop: '0.2rem' }}
                              />
                              <div>
                                <div style={{ fontWeight: 700, color: '#003858', fontSize: '0.9rem' }}>
                                  {tpl.title}
                                </div>
                                <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.15rem' }}>
                                  Next step: {tpl.nextStep}
                                </div>
                              </div>
                            </div>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '0.18rem 0.6rem',
                                borderRadius: '999px',
                                flexShrink: 0,
                                background: isSusp ? '#FEF2F2' : '#F0FDFA',
                                color: isSusp ? '#B91C1C' : '#0F766E',
                                border: isSusp ? '1px solid #FECACA' : '1px solid #99F6E4'
                              }}
                            >
                              {isSusp ? 'Suspicious' : 'Not Suspicious'}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {/* 3–6 Month Follow-Up Interval Selector (Barry's CONSUMERS.docx rule!) */}
                    {selectedAssessment === 'not_suspicious' && (
                      <div style={{ marginBottom: '1rem', padding: '0.85rem 1rem', borderRadius: '8px', background: '#F0FDFA', border: '1px solid #99F6E4' }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F766E', marginBottom: '0.5rem' }}>
                          Follow-Up Timeframe Back to Same Provider (3–6 Months):
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {([3, 4, 5, 6] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setFollowupMonths(m)}
                              style={{
                                padding: '0.4rem 0.9rem',
                                borderRadius: '999px',
                                border: followupMonths === m ? '2px solid #0F766E' : '1px solid #99F6E4',
                                background: followupMonths === m ? '#0F766E' : '#FFFFFF',
                                color: followupMonths === m ? '#FFFFFF' : '#0F766E',
                                fontWeight: 700,
                                fontSize: '0.82rem',
                                cursor: 'pointer'
                              }}
                            >
                              {m} Months
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="form-group">
                      <label className="form-label" htmlFor="provider-notes">
                        Optional Clinical Impression Notes (Encrypted Patient Dashboard Only)
                      </label>
                      <textarea
                        id="provider-notes"
                        className="form-input"
                        rows={2}
                        placeholder="Optional custom guidance (leave blank to use your accepted template wording)."
                        value={clinicalNotes}
                        onChange={(e) => setClinicalNotes(e.target.value)}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                      {assessInlineFeedback && (
                        <div
                          role="status"
                          style={{
                            padding: '0.75rem 0.95rem',
                            borderRadius: '10px',
                            fontSize: '0.84rem',
                            fontWeight: 600,
                            background: assessInlineFeedback.tone === 'ok' ? '#ECFDF5' : '#FEF2F2',
                            border: assessInlineFeedback.tone === 'ok' ? '1px solid #A7F3D0' : '1px solid #FECACA',
                            color: assessInlineFeedback.tone === 'ok' ? '#065F46' : '#991B1B'
                          }}
                        >
                          {assessInlineFeedback.text}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={!selectedAssessment || selectedAssessment === 'retake' || submitting}
                        className="btn-primary"
                        style={{
                          width: '100%',
                          justifyContent: 'center',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          opacity: !selectedAssessment || selectedAssessment === 'retake' || submitting ? 0.55 : 1
                        }}
                      >
                        {submitting && <span className="adm-spinner adm-spinner-sm adm-spinner-btn" aria-hidden="true" />}
                        <span>{submitting ? 'Completing Review & Notifying...' : '✓ Complete Review & Notify Consumer'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setSelectedTemplateId('');
                          setSelectedAssessment('retake');
                          void submitAssessmentPayload('retake', null);
                        }}
                        style={{
                          width: '100%',
                          padding: '0.72rem 1rem',
                          borderRadius: '10px',
                          border: '1.5px solid #F59E0B',
                          background: '#FFFBEB',
                          color: '#B45309',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          cursor: 'pointer'
                        }}
                      >
                        ↺ Request Re-upload (Do-Over · Free 0 Credits)
                      </button>
                    </div>

                    <div style={{ marginTop: '0.85rem', paddingTop: '0.7rem', borderTop: '1px solid #E2E8F0', fontSize: '0.8rem', color: '#475569' }}>
                      Their gender preference for their appointment is{' '}
                      <strong style={{ textTransform: 'capitalize' }}>
                        {caseDetail.submission.genderPref === 'no_preference' || !caseDetail.submission.genderPref
                          ? 'No preference'
                          : caseDetail.submission.genderPref}
                      </strong>
                      .
                    </div>
                  </form>
                </div>

                {/* 5. Consumer Reachability, Decision Proof & Certified Letter Legal Panel */}
                <div className="adm-card" style={{ padding: '1.25rem 1.4rem' }}>
                  <h3 style={{ fontSize: '0.96rem', color: '#003858', margin: '0 0 0.65rem' }}>
                    Consumer Reachability &amp; Proof Tracker (Certified Letter Safeguard)
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem', fontSize: '0.84rem', marginBottom: '0.9rem' }}>
                    <div>
                      <strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Consumer Viewed Result</strong>
                      {caseDetail.submission.consumerViewedAt
                        ? `✓ Viewed ${formatDateTime(caseDetail.submission.consumerViewedAt)}`
                        : 'Not viewed in portal yet'}
                    </div>
                    <div>
                      <strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Recorded Care Decision</strong>
                      {decisionLabel(caseDetail.submission.consumerDecision)}
                      {caseDetail.submission.consumerDecisionAt && (
                        <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                          {formatDateTime(caseDetail.submission.consumerDecisionAt)}
                        </div>
                      )}
                      {caseDetail.submission.consumerDecisionNotes && (
                        <div style={{ fontSize: '0.76rem', fontStyle: 'italic', color: '#475569' }}>
                          &ldquo;{caseDetail.submission.consumerDecisionNotes}&rdquo;
                        </div>
                      )}
                    </div>
                    <div>
                      <strong style={{ color: '#64748B', display: 'block', fontSize: '0.72rem' }}>Contact / Certified Letter Status</strong>
                      <span style={{ fontWeight: 700, color: caseDetail.submission.contactStatus === 'unreachable_certified_letter' ? '#B91C1C' : caseDetail.submission.contactStatus === 'reached' ? '#047857' : '#B45309' }}>
                        {caseDetail.submission.contactStatus === 'unreachable_certified_letter'
                          ? '⚠ Unreachable — Send Certified Letter'
                          : caseDetail.submission.contactStatus === 'reached'
                            ? '✓ Consumer Reached'
                            : 'Pending Contact Confirmation'}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={contactBusy}
                      className="adm-btn adm-btn-outline"
                      onClick={() => void handleContactStatus(caseDetail.submission.trackingId, 'reached')}
                    >
                      Mark Consumer Reached
                    </button>
                    <button
                      type="button"
                      disabled={contactBusy}
                      className="adm-btn"
                      style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C' }}
                      onClick={() =>
                        void handleContactStatus(
                          caseDetail.submission.trackingId,
                          'unreachable_certified_letter'
                        )
                      }
                    >
                      ⚠ Flag Unreachable — Certified Letter Needed
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
          </>
        )}
          </>
        )}
      </main>

      {/* Fixed Floating Toast Notification (Always Visible Regardless of Scroll!) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            right: '1.5rem',
            zIndex: 1400,
            maxWidth: '420px',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
            padding: '0.95rem 1.15rem',
            borderRadius: '12px',
            fontSize: '0.86rem',
            fontWeight: 600,
            lineHeight: 1.45,
            background: toast.tone === 'ok' ? '#065F46' : '#991B1B',
            color: '#FFFFFF',
            boxShadow: '0 14px 34px rgba(0, 30, 50, 0.28)'
          }}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            style={{ background: 'none', border: 'none', color: '#FFFFFF', opacity: 0.85, cursor: 'pointer', fontWeight: 800, padding: 0, fontSize: '0.95rem' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Photo Zoom Lightbox */}
      {lightboxUrl && (
        <div
          className="modal-overlay open"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          style={{ zIndex: 1300, background: 'rgba(2, 16, 28, 0.86)' }}
        >
          <div style={{ position: 'relative', maxWidth: '92vw', maxHeight: '90vh' }} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              style={{ position: 'absolute', top: '-38px', right: 0, background: '#FFFFFF', color: '#003858', border: 'none', borderRadius: '6px', padding: '0.35rem 0.75rem', fontWeight: 700, cursor: 'pointer' }}
            >
              Close ✕
            </button>
            <img src={lightboxUrl} alt="Zoomed lesion view" style={{ maxWidth: '90vw', maxHeight: '85vh', borderRadius: '10px', display: 'block' }} />
          </div>
        </div>
      )}
    </div>
  );
};
