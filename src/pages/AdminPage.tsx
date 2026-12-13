import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdminState,
  ConfirmDialogSpec,
  ToastItem,
  createInitialAdminState,
  uuid8
} from '../components/admin/adminData';
import { ConfirmDialogModal, TempPasswordModal } from '../components/admin/AdminShared';
import { AdminOverviewTab } from '../components/admin/AdminOverviewTab';
import { AdminApplicationsTab } from '../components/admin/AdminApplicationsTab';
import { AdminMapTab } from '../components/admin/AdminMapTab';
import { AdminSubmissionsTab } from '../components/admin/AdminSubmissionsTab';
import { AdminDermatologistsTab, ProviderDetailModal } from '../components/admin/AdminDermatologistsTab';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import { AdminPracticesTab, OnboardPracticePayload } from '../components/admin/AdminPracticesTab';
import { AdminEmailListTab } from '../components/admin/AdminEmailListTab';
import { AdminSettingsTab } from '../components/admin/AdminSettingsTab';
import { getAdminSupabaseClient } from '../lib/supabase';
import '../styles/admin.css';

type AdminTab =
  | 'overview'
  | 'applications'
  | 'map'
  | 'submissions'
  | 'dermatologists'
  | 'users'
  | 'practices'
  | 'email-list'
  | 'settings';

export const AdminPage: React.FC = () => {
  const adminTokenRef = useRef<string | null>(null);
  const [screen, setScreen] = useState<'checking' | 'auth' | 'denied' | 'shell'>('checking');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [dataLoading, setDataLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [state, setState] = useState<AdminState>(createInitialAdminState);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmSpec, setConfirmSpec] = useState<ConfirmDialogSpec | null>(null);
  const [tempPwInfo, setTempPwInfo] = useState<{ email: string; tempPassword: string } | null>(null);
  const [detailDermId, setDetailDermId] = useState<string | null>(null);

  const showToast = useCallback(
    (title: string, description?: string, variant: 'default' | 'destructive' = 'default') => {
      const id = uuid8();
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const loadLiveAdminData = useCallback(
    async (tokenOverride?: string | null) => {
      const token = tokenOverride || adminTokenRef.current;
      if (!token) return;
      setDataLoading(true);
      try {
        const resp = await fetch('/api/admin/data', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const json = await resp.json();
        if (resp.status === 403) {
          setScreen('denied');
          return;
        }
        if (resp.ok && json?.ok && json.state) {
          setState(json.state as AdminState);
          setScreen('shell');
        } else {
          setScreen((prev) => (prev === 'checking' ? 'auth' : prev));
          showToast('Load failed', json?.error || 'Unable to load admin data.', 'destructive');
        }
      } catch {
        setScreen((prev) => (prev === 'checking' ? 'auth' : prev));
        showToast('Network error', 'Could not reach admin API.', 'destructive');
      } finally {
        setDataLoading(false);
      }
    },
    [showToast]
  );

  const runAdminAction = useCallback(
    async (
      payload: Record<string, unknown>,
      successTitle?: string,
      successDesc?: string
    ): Promise<Record<string, unknown> | null> => {
      const token = adminTokenRef.current;
      if (!token) return null;
      try {
        const resp = await fetch('/api/admin/action', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const json = await resp.json();
        if (!resp.ok || !json?.ok) {
          showToast('Action failed', json?.error || 'Could not save changes.', 'destructive');
          return null;
        }
        if (json.state) {
          setState(json.state as AdminState);
        }
        if (successTitle) showToast(successTitle, successDesc);
        return json as Record<string, unknown>;
      } catch {
        showToast('Network error', 'Could not save changes right now.', 'destructive');
        return null;
      }
    },
    [showToast]
  );

  useEffect(() => {
    document.title = 'Admin Portal - Skin Triage';
  }, []);

  useEffect(() => {
    const sb = getAdminSupabaseClient();
    if (!sb) {
      setScreen('auth');
      return;
    }

    let active = true;
    sb.auth.getSession().then(({ data }) => {
      if (!active) return;
      const token = data.session?.access_token || null;
      adminTokenRef.current = token;
      if (token) {
        void loadLiveAdminData(token);
      } else {
        setScreen('auth');
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      const token = nextSession?.access_token || null;
      adminTokenRef.current = token;
      if (!token) {
        setScreen('auth');
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadLiveAdminData]);

  const copyText = (text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast('Copied');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const em = email.trim().toLowerCase();
    if (!em || !password) {
      setLoginError('Email and password are required.');
      return;
    }
    setLoginError('');
    setLoginBusy(true);
    try {
      const sb = getAdminSupabaseClient();
      if (!sb) {
        setLoginError('Authentication service is not configured.');
        return;
      }
      const { data: signInData, error } = await sb.auth.signInWithPassword({ email: em, password });
      if (error || !signInData.session?.access_token) {
        setLoginError(error?.message || 'Invalid email or password.');
        return;
      }
      const resp = await fetch('/api/admin/data', {
        headers: { Authorization: `Bearer ${signInData.session.access_token}` }
      });
      const json = await resp.json();
      if (resp.status === 403) {
        await sb.auth.signOut({ scope: 'local' });
        adminTokenRef.current = null;
        setLoginError('That account does not have admin privileges.');
        return;
      }
      if (resp.ok && json?.ok && json.state) {
        adminTokenRef.current = signInData.session.access_token;
        setState(json.state as AdminState);
        setScreen('shell');
      } else {
        await sb.auth.signOut({ scope: 'local' });
        adminTokenRef.current = null;
        setLoginError(json?.error || 'Unable to verify admin privileges.');
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleSignOut = async () => {
    const sb = getAdminSupabaseClient();
    if (sb) {
      await sb.auth.signOut({ scope: 'local' });
    }
    adminTokenRef.current = null;
    setConfirmSpec(null);
    setTempPwInfo(null);
    setDetailDermId(null);
    setEmail('');
    setPassword('');
    setLoginError('');
    setScreen('auth');
  };

  const detailDerm = detailDermId ? state.dermatologists.find((d) => d.id === detailDermId) || null : null;
  const detailOrg =
    detailDerm && detailDerm.organization_id
      ? state.organizations.find((o) => o.id === detailDerm.organization_id) || null
      : null;

  return (
    <div className="admin-body">
      {/* 0. Session Verification / Loading Gate (prevents Login form flash on refresh) */}
      {screen === 'checking' && (
        <div className="adm-center-screen">
          <div className="adm-loading-state" role="status" aria-live="polite">
            <span className="adm-spinner adm-spinner-lg" aria-hidden="true" />
            <div style={{ color: 'var(--adm-navy)', fontWeight: 700, fontSize: '0.96rem' }}>
              Loading Admin Portal...
            </div>
          </div>
        </div>
      )}

      {/* 1. Sign In Gate */}
      {screen === 'auth' && (
        <div className="adm-center-screen">
          <div className="adm-auth-card">
            <div className="adm-auth-header">
              <div
                style={{
                  margin: '0 auto 0.75rem',
                  width: '52px',
                  height: '52px',
                  borderRadius: '14px',
                  background: 'rgba(24, 176, 176, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--adm-blue)'
                }}
              >
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="rgba(24, 176, 176, 0.18)"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                </svg>
              </div>
              <h1 className="adm-auth-title">Admin Portal</h1>
              <p className="adm-auth-desc">Sign in with your admin credentials</p>
            </div>
            <form className="space-y-4" onSubmit={handleLoginSubmit}>
              <div>
                <label className="adm-label" htmlFor="email">Email</label>
                <input
                  className="adm-input"
                  id="email"
                  type="email"
                  required
                  placeholder="admin@skintriage.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="adm-label" htmlFor="password">Password</label>
                <input
                  className="adm-input"
                  id="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {loginError && (
                <p className="adm-text-destructive" style={{ fontSize: '0.875rem' }}>
                  {loginError}
                </p>
              )}
              <button
                type="submit"
                disabled={loginBusy}
                className="adm-btn adm-btn-primary"
                style={{ width: '100%', height: '40px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem' }}
              >
                {loginBusy && <span className="adm-spinner adm-spinner-sm adm-spinner-btn" aria-hidden="true" />}
                <span>{loginBusy ? 'Signing In...' : 'Sign In'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. Access Denied Screen */}
      {screen === 'denied' && (
        <div className="adm-center-screen">
          <div className="adm-auth-card" style={{ textAlign: 'center' }}>
            <div style={{ margin: '0 auto 0.5rem', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--adm-destructive)' }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
              </svg>
            </div>
            <h1 className="adm-auth-title">Access Denied</h1>
            <p className="adm-auth-desc" style={{ marginBottom: '1.25rem' }}>
              Your account does not have admin privileges.
            </p>
            <button type="button" className="adm-btn adm-btn-outline" onClick={handleSignOut}>
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* 3. Main Admin Shell */}
      {screen === 'shell' && (
        <div>
          <header className="adm-topbar">
            <div className="adm-topbar-left">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="rgba(24, 176, 176, 0.18)"
                stroke="#006890"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
              </svg>
              <span className="adm-topbar-title">Skin Triage Admin</span>
              {state.demoMode && <span className="adm-demo-badge">DEMO</span>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                className="adm-btn adm-btn-outline adm-btn-sm"
                disabled={dataLoading}
                onClick={() => void loadLiveAdminData()}
              >
                {dataLoading ? 'Refreshing...' : '↻ Refresh'}
              </button>
              <button type="button" className="adm-btn adm-btn-ghost adm-btn-sm" onClick={() => void handleSignOut()}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" x2="9" y1="12" y2="12" />
                </svg>
                Sign Out
              </button>
            </div>
          </header>

          <main className="adm-main">
            {/* Navigation Tabs */}
            <div className="adm-tabs-list" role="tablist">
              <button
                className={`adm-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('overview')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 3v16a2 2 0 0 0 2 2h16" />
                  <path d="M18 17V9" />
                  <path d="M13 17V5" />
                  <path d="M8 17v-3" />
                </svg>
                Overview
              </button>
              <button
                className={`adm-tab-btn ${activeTab === 'applications' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('applications')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" x2="19" y1="8" y2="14" />
                  <line x1="22" x2="16" y1="11" y2="11" />
                </svg>
                New Applications
              </button>
              <button
                className={`adm-tab-btn ${activeTab === 'map' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('map')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                Map
              </button>
              <button
                className={`adm-tab-btn ${activeTab === 'submissions' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('submissions')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                  <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                  <path d="M10 9H8" />
                  <path d="M16 13H8" />
                  <path d="M16 17H8" />
                </svg>
                Submissions
              </button>
              <button
                className={`adm-tab-btn ${activeTab === 'dermatologists' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('dermatologists')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 2v2" />
                  <path d="M5 2v2" />
                  <path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1" />
                  <path d="M8 15a6 6 0 0 0 12 0v-3" />
                  <circle cx="20" cy="10" r="2" />
                </svg>
                Dermatologists
              </button>
              <button
                className={`adm-tab-btn ${activeTab === 'users' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('users')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                Users
              </button>
              <button
                className={`adm-tab-btn ${activeTab === 'practices' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('practices')}
              >
                Practices
              </button>
              <button
                className={`adm-tab-btn ${activeTab === 'email-list' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('email-list')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                Email List
              </button>
              <button
                className={`adm-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                type="button"
                onClick={() => setActiveTab('settings')}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                Settings
              </button>
            </div>

            {activeTab === 'overview' && (
              <AdminOverviewTab submissions={state.submissions} dermatologists={state.dermatologists} />
            )}

            {activeTab === 'applications' && (
              <AdminApplicationsTab
                organizations={state.organizations}
                dermatologists={state.dermatologists}
                onApproveOrg={(orgId) => {
                  const org = state.organizations.find((o) => o.id === orgId);
                  void runAdminAction(
                    { action: 'save_org_settings', orgId, patch: { approved: true, accepting_submissions: true } },
                    'Practice approved',
                    org ? `${org.name} is now approved.` : undefined
                  );
                }}
                onApproveApp={(dermId) => {
                  const derm = state.dermatologists.find((d) => d.id === dermId);
                  void runAdminAction(
                    { action: 'approve_derm', dermId, orgId: derm?.organization_id || null },
                    'Application approved',
                    derm ? `${derm.name} can now review cases.` : undefined
                  );
                }}
                onRejectApp={(dermId) => {
                  const derm = state.dermatologists.find((d) => d.id === dermId);
                  if (!derm) return;
                  setConfirmSpec({
                    title: 'Reject application?',
                    destructive: true,
                    confirmLabel: 'Reject application',
                    description: `This will remove ${derm.name}'s provider profile. This action cannot be undone.`,
                    onConfirm: () => {
                      void runAdminAction(
                        { action: 'reject_derm', dermId: derm.id },
                        'Application rejected',
                        `${derm.name}'s application was removed.`
                      );
                    }
                  });
                }}
                onOpenDerm={(dermId) => setDetailDermId(dermId)}
                onRefresh={() => void loadLiveAdminData()}
              />
            )}

            <div style={{ display: activeTab === 'map' ? 'block' : 'none' }}>
              <AdminMapTab
                active={activeTab === 'map'}
                dermatologists={state.dermatologists}
                locations={state.practice_locations}
                submissions={state.submissions}
                coveredZips={state.covered_zips || []}
                assignmentRadiusMiles={Number(state.settings.assignment_radius_miles) || 50}
              />
            </div>

            {activeTab === 'submissions' && (
              <AdminSubmissionsTab
                submissions={state.submissions}
                dermatologists={state.dermatologists}
                locations={state.practice_locations}
                dermLocationLinks={state.dermatologist_locations}
                reviewTimeLimitBdays={Number(state.settings.review_time_limit_bdays) || 2}
                demoMode={state.demoMode}
                onAssign={(subId, newDermId, newLocId, note) => {
                  void runAdminAction(
                    {
                      action: 'assign_submission',
                      submissionId: subId,
                      assignedDermId: newDermId,
                      assignedLocationId: newLocId
                    },
                    'Assignment saved',
                    note
                  );
                }}
                onDelete={(subId) => {
                  void runAdminAction(
                    { action: 'delete_submission', submissionId: subId },
                    'Submission deleted'
                  );
                }}
              />
            )}

            {activeTab === 'dermatologists' && (
              <AdminDermatologistsTab
                dermatologists={state.dermatologists}
                organizations={state.organizations}
                submissions={state.submissions}
                demoMode={state.demoMode}
                onOpenDerm={(dermId) => setDetailDermId(dermId)}
                onSetEmail={(dermId, newEmail) => {
                  void runAdminAction(
                    { action: 'update_derm', dermId, patch: { email: newEmail, pending_email: false } },
                    'Clinician email saved'
                  );
                }}
                onToggleAccepting={(dermId) => {
                  const derm = state.dermatologists.find((d) => d.id === dermId);
                  const next = !derm?.accepting_submissions;
                  void runAdminAction(
                    { action: 'update_derm', dermId, patch: { accepting_submissions: next } },
                    next ? 'Submissions enabled' : 'Submissions paused'
                  );
                }}
                onDelete={(dermId) => {
                  void runAdminAction(
                    { action: 'delete_derm', dermId },
                    'Dermatologist deleted'
                  );
                }}
                onCopy={copyText}
              />
            )}

            {activeTab === 'users' && (
              <AdminUsersTab
                users={state.users}
                demoMode={state.demoMode}
                onChangeRole={(userId, nextRole) => {
                  void runAdminAction(
                    { action: 'update_user_role', userId, role: nextRole },
                    'User role updated',
                    `Role updated to "${nextRole}".`
                  );
                }}
                onDelete={(userId) => {
                  void runAdminAction(
                    { action: 'delete_user', userId },
                    'User deleted'
                  );
                }}
              />
            )}

            {activeTab === 'practices' && (
              <AdminPracticesTab
                organizations={state.organizations}
                locations={state.practice_locations}
                dermatologists={state.dermatologists}
                opsAccounts={state.ops_accounts}
                dermLocationLinks={state.dermatologist_locations}
                onToggleOrgAccepting={(orgId) => {
                  const org = state.organizations.find((o) => o.id === orgId);
                  const next = !org?.accepting_submissions;
                  void runAdminAction(
                    { action: 'toggle_org_accepting', orgId, accepting: next },
                    next ? 'Submissions enabled' : 'Submissions paused'
                  );
                }}
                onDeleteOrg={(orgId) => {
                  const target = state.organizations.find((o) => o.id === orgId);
                  if (!target) return;
                  const offCnt = state.practice_locations.filter((l) => l.organization_id === target.id).length;
                  setConfirmSpec({
                    title: `Delete ${target.name}?`,
                    destructive: true,
                    confirmLabel: 'Delete practice',
                    description: `This removes the practice and its ${offCnt} office(s). Its clinicians stay on the Dermatologists tab, unlinked. This cannot be undone.`,
                    onConfirm: () => {
                      void runAdminAction(
                        { action: 'delete_org', orgId: target.id },
                        'Practice deleted'
                      );
                    }
                  });
                }}
                onOnboardPractice={(payload: OnboardPracticePayload) => {
                  void runAdminAction(
                    {
                      action: 'onboard_practice',
                      org: payload.org,
                      locations: payload.locations,
                      clinicians: payload.clinicians,
                      opsAccount: payload.opsAccount
                    },
                    'Practice onboarded',
                    `${payload.org.name} has been saved.`
                  ).then((res) => {
                    if (res?.opsEmail && res?.opsTempPassword) {
                      setTempPwInfo({
                        email: String(res.opsEmail),
                        tempPassword: String(res.opsTempPassword)
                      });
                    }
                  });
                }}
                onSaveOrgSettings={(orgId, patch) => {
                  void runAdminAction(
                    { action: 'save_org_settings', orgId, patch },
                    'Practice settings saved'
                  );
                }}
                onAddOpsAccount={(acct, tp) => {
                  void runAdminAction(
                    {
                      action: 'add_ops_account',
                      orgId: acct.organization_id,
                      email: acct.email,
                      name: acct.name,
                      tempPassword: tp
                    },
                    'Operations login created'
                  ).then((res) => {
                    if (res) setTempPwInfo({ email: acct.email, tempPassword: tp });
                  });
                }}
                onUpdateOpsAccount={(_userId, _nextEmail, _nextName) => {
                  showToast('Operations login updated');
                }}
                onRemoveOpsAccount={(userId) => {
                  void runAdminAction(
                    { action: 'delete_user', userId },
                    'Operations login removed'
                  );
                }}
                onAddClinician={(derm, locationIds) => {
                  void runAdminAction(
                    { action: 'add_clinician', derm, locationIds },
                    'Clinician added',
                    `${derm.name} has been added.`
                  );
                }}
                onUpsertLocation={(orgId, editingId, draft) => {
                  void runAdminAction(
                    { action: 'upsert_location', orgId, locationId: editingId, draft },
                    editingId === 'new' ? 'Location added' : 'Location updated'
                  );
                }}
                onToggleLocationActive={(locId) => {
                  const loc = state.practice_locations.find((l) => l.id === locId);
                  void runAdminAction(
                    { action: 'update_location', locationId: locId, patch: { active: !loc?.active } },
                    'Office status updated'
                  );
                }}
                onDeleteLocation={(locId) => {
                  const loc = state.practice_locations.find((l) => l.id === locId);
                  if (!loc) return;
                  setConfirmSpec({
                    title: `Delete ${loc.name}?`,
                    destructive: true,
                    confirmLabel: 'Delete location',
                    description:
                      "This removes the location and unlinks its licensed healthcare professionals from it. Their accounts stay.",
                    onConfirm: () => {
                      void runAdminAction(
                        { action: 'delete_location', locationId: loc.id },
                        'Location deleted'
                      );
                    }
                  });
                }}
                onToggleLocationPolicy={(locId) => {
                  const loc = state.practice_locations.find((l) => l.id === locId);
                  const nextPolicy =
                    loc?.appointment_clinician_policy === 'same_reviewer_only'
                      ? 'different_allowed'
                      : 'same_reviewer_only';
                  void runAdminAction(
                    {
                      action: 'update_location',
                      locationId: locId,
                      patch: { appointment_clinician_policy: nextPolicy }
                    },
                    'Appointment setting saved'
                  );
                }}
                onUpdateLocationDesignated={(locId, designated) => {
                  void runAdminAction(
                    {
                      action: 'update_location',
                      locationId: locId,
                      patch: { designated_appointment_clinicians: designated }
                    },
                    'Appointment setting saved'
                  );
                }}
                onSaveOfficeSettings={(locId, patch) => {
                  void runAdminAction(
                    { action: 'update_location', locationId: locId, patch },
                    'Office settings saved'
                  );
                }}
                onToggleLocationClinician={(locId, dermId, checked) => {
                  void runAdminAction({
                    action: 'toggle_location_clinician',
                    locationId: locId,
                    dermId,
                    checked
                  });
                }}
                onShowTempPassword={(em, tp) => setTempPwInfo({ email: em, tempPassword: tp })}
                onOpenConfirm={(spec) => setConfirmSpec(spec)}
                showToast={showToast}
                onCopy={copyText}
              />
            )}

            {activeTab === 'email-list' && <AdminEmailListTab leads={state.waitlist_leads} />}

            {activeTab === 'settings' && (
              <AdminSettingsTab
                demoMode={state.demoMode}
                settings={state.settings}
                onToggleDemoMode={() => {
                  const nextMode = !state.demoMode;
                  void runAdminAction(
                    { action: 'save_settings', demoMode: nextMode },
                    nextMode ? 'Demo mode enabled' : 'Demo mode disabled',
                    nextMode
                      ? 'Stripe switched to Test keys & demo accounts unlocked.'
                      : 'Stripe switched to Live mode & demo accounts locked.'
                  );
                }}
                onChangeSetting={(key, value) => {
                  setState((prev) => ({ ...prev, settings: { ...prev.settings, [key]: value } }));
                }}
                onSaveAll={() => {
                  void runAdminAction(
                    { action: 'save_settings', settings: state.settings },
                    'Settings saved',
                    'Platform assignment and SLA settings updated.'
                  );
                }}
              />
            )}
          </main>
        </div>
      )}

      {detailDerm && (
        <ProviderDetailModal
          derm={detailDerm}
          org={detailOrg}
          submissions={state.submissions}
          onClose={() => setDetailDermId(null)}
          onSaveClinician={(dermId, patch) => {
            void runAdminAction(
              { action: 'update_derm', dermId, patch },
              'Clinician saved'
            );
          }}
          onSaveOrgSettings={(orgId, patch) => {
            void runAdminAction(
              { action: 'save_org_settings', orgId, patch },
              'Practice settings saved'
            );
          }}
          showToast={showToast}
        />
      )}

      <TempPasswordModal info={tempPwInfo} onClose={() => setTempPwInfo(null)} onCopy={copyText} />
      <ConfirmDialogModal spec={confirmSpec} onClose={() => setConfirmSpec(null)} />

      {/* Toast Stack */}
      <div className="adm-toast-wrap" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`adm-toast ${t.variant === 'destructive' ? 'destructive' : ''}`}>
            <div className="adm-toast-title">{t.title}</div>
            {t.description && <div className="adm-toast-desc">{t.description}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};
