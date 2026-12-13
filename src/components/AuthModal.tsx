import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const AuthModal: React.FC = () => {
  const {
    loginModalOpen,
    loginModalInitialTab,
    loginModalInitialView,
    closeLoginModal,
    signIn,
    signUp,
    sendOtp,
    resetPassword
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [tab, setTab] = useState<'patient' | 'provider'>('patient');
  const [mode, setMode] = useState<'signin' | 'signup' | 'otp' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [demoModeOn, setDemoModeOn] = useState(false);

  useEffect(() => {
    if (loginModalOpen) {
      setTab(loginModalInitialTab);
      setMode(loginModalInitialView);
      setErrorMsg('');
      setNoticeMsg('');
      setPassword('');
      setConfirmPassword('');
      fetch('/api/admin/mode')
        .then((r) => r.json())
        .then((d) => setDemoModeOn(Boolean(d?.demoMode)))
        .catch(() => setDemoModeOn(false));
    }
  }, [loginModalOpen, loginModalInitialTab, loginModalInitialView]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && loginModalOpen) closeLoginModal();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [loginModalOpen, closeLoginModal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'otp') {
        const res = await sendOtp(trimmedEmail);
        if (!res.ok) {
          setErrorMsg(res.error || 'Unable to send sign-in code.');
        } else {
          setNoticeMsg(`Sign-in link/code sent to ${trimmedEmail}. Please check your inbox.`);
        }
        return;
      }

      if (mode === 'forgot') {
        const res = await resetPassword(trimmedEmail);
        if (!res.ok) {
          setErrorMsg(res.error || 'Unable to send password reset email.');
        } else {
          setNoticeMsg(`Password reset link sent to ${trimmedEmail}. Please check your inbox.`);
        }
        return;
      }

      if (mode === 'signup') {
        if (password.length < 6) {
          setErrorMsg('Password must be at least 6 characters.');
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg('Passwords do not match.');
          return;
        }
        const res = await signUp(trimmedEmail, password);
        if (!res.ok) {
          setErrorMsg(res.error || 'Unable to create account.');
          return;
        }
        if (res.needsEmailConfirmation) {
          setNoticeMsg(
            `Account created! Please click the confirmation link sent to ${trimmedEmail}, then sign in.`
          );
          setMode('signin');
          setPassword('');
          setConfirmPassword('');
          return;
        }
        closeLoginModal();
        if (location.pathname !== '/submit') {
          navigate('/my-screenings');
        }
        return;
      }

      // Sign in with password
      const lowerEmail = trimmedEmail.toLowerCase();
      if (
        !demoModeOn &&
        (lowerEmail === 'demo-doctor@skintriage.org' || lowerEmail === 'demo-patient@skintriage.org')
      ) {
        setErrorMsg('Demo testing accounts are only available when Demo Mode is ON.');
        return;
      }

      const res = await signIn(trimmedEmail, password);
      if (!res.ok) {
        setErrorMsg(res.error || 'Invalid email or password.');
        return;
      }
      closeLoginModal();
      if (tab === 'provider') {
        navigate('/provider');
      } else if (location.pathname !== '/submit') {
        navigate('/my-screenings');
      }
    } finally {
      setBusy(false);
    }
  };

  const canSubmit =
    !busy &&
    email.trim().length > 0 &&
    (mode === 'otp' ||
      mode === 'forgot' ||
      (mode === 'signin' && password.length > 0) ||
      (mode === 'signup' && password.length >= 6 && confirmPassword.length >= 6));

  const titleText =
    mode === 'signup'
      ? 'Create Account'
      : mode === 'forgot'
        ? 'Reset Password'
        : 'Log In';

  return (
    <div
      className={`modal-overlay ${loginModalOpen ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLoginModal();
      }}
    >
      <div className="modal-content-card">
        <button
          type="button"
          className="modal-close-btn"
          onClick={closeLoginModal}
          aria-label="Close dialog"
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <h3
          id="modal-login-title"
          style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '1.15rem' }}
        >
          {titleText}
        </h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '0.25rem',
            background: 'var(--bg-muted)',
            padding: '0.25rem',
            borderRadius: 'var(--radius-md)',
            marginBottom: '1.25rem'
          }}
        >
          <button
            type="button"
            onClick={() => {
              setTab('patient');
              setErrorMsg('');
              setNoticeMsg('');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              padding: '0.6rem 0.75rem',
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              background: tab === 'patient' ? '#FFFFFF' : 'transparent',
              color: tab === 'patient' ? 'var(--brand-navy-900)' : 'var(--text-muted)',
              boxShadow: tab === 'patient' ? 'var(--shadow-sm)' : 'none'
            }}
          >
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>Individual</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('provider');
              if (mode === 'signup') setMode('signin');
              setErrorMsg('');
              setNoticeMsg('');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              padding: '0.6rem 0.75rem',
              border: 'none',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              background: tab === 'provider' ? '#FFFFFF' : 'transparent',
              color: tab === 'provider' ? 'var(--brand-navy-900)' : 'var(--text-muted)',
              boxShadow: tab === 'provider' ? 'var(--shadow-sm)' : 'none'
            }}
          >
            <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
              <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
              <circle cx="20" cy="10" r="2" />
            </svg>
            <span>Health Professionals</span>
          </button>
        </div>

        {errorMsg && (
          <p
            role="alert"
            style={{
              color: '#DC2626',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: 'var(--radius-sm)',
              padding: '0.6rem 0.8rem',
              fontSize: '0.82rem',
              fontWeight: 600,
              marginBottom: '0.85rem'
            }}
          >
            {errorMsg}
          </p>
        )}

        {noticeMsg && (
          <div
            style={{
              marginBottom: '0.85rem',
              padding: '0.75rem 0.9rem',
              borderRadius: 'var(--radius-sm)',
              background: '#F0FDFA',
              border: '1px solid #99F6E4',
              color: '#0F766E',
              fontSize: '0.82rem',
              textAlign: 'center',
              fontWeight: 500
            }}
          >
            {noticeMsg}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
            {tab === 'provider'
              ? 'Sign in with your health professional account credentials.'
              : mode === 'signup'
                ? 'Create an encrypted account to manage your screenings and credits.'
                : mode === 'forgot'
                  ? 'Enter your email and we will send a secure password reset link.'
                  : 'Enter the email you used during your submission.'}
          </p>

          {demoModeOn && mode === 'signin' && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.6rem',
                flexWrap: 'wrap',
                marginBottom: '1rem',
                padding: '0.6rem 0.8rem',
                borderRadius: '10px',
                background: '#F0F9FF',
                border: '1px solid #BAE6FD',
                fontSize: '0.78rem',
                color: '#0369A1'
              }}
            >
              <div>
                <strong>Demo Mode Active</strong>
                <div style={{ fontSize: '0.73rem', opacity: 0.9 }}>
                  {tab === 'provider' ? 'demo-doctor@skintriage.org' : 'demo-patient@skintriage.org'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setNoticeMsg('');
                  if (tab === 'provider') {
                    setEmail('demo-doctor@skintriage.org');
                    setPassword('DemoDoctor2026!');
                  } else {
                    setEmail('demo-patient@skintriage.org');
                    setPassword('DemoPatient2026!');
                  }
                }}
                style={{
                  padding: '0.35rem 0.7rem',
                  borderRadius: '8px',
                  border: '1px solid #0284C7',
                  background: '#FFFFFF',
                  color: '#0369A1',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Use Demo {tab === 'provider' ? 'Doctor' : 'Patient'}
              </button>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="auth-modal-email">Email</label>
            <input
              type="email"
              id="auth-modal-email"
              className="form-input"
              required
              autoComplete="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {(mode === 'signin' || mode === 'signup') && (
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label" htmlFor="auth-modal-password">Password</label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg('');
                      setNoticeMsg('');
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      fontSize: '0.76rem',
                      color: 'var(--brand-cyan-500)',
                      cursor: 'pointer',
                      fontWeight: 600
                    }}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                type="password"
                id="auth-modal-password"
                className="form-input"
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}

          {mode === 'signup' && (
            <div className="form-group">
              <label className="form-label" htmlFor="auth-modal-confirm">Confirm Password</label>
              <input
                type="password"
                id="auth-modal-confirm"
                className="form-input"
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="btn-primary"
            style={{
              width: '100%',
              borderRadius: 'var(--radius-md)',
              padding: '0.75rem',
              justifyContent: 'center',
              opacity: canSubmit ? 1 : 0.5,
              cursor: canSubmit ? 'pointer' : 'not-allowed'
            }}
          >
            {busy
              ? 'Please wait...'
              : mode === 'signup'
                ? 'Create Account'
                : mode === 'otp'
                  ? 'Send Sign-In Link'
                  : mode === 'forgot'
                    ? 'Send Reset Link'
                    : tab === 'provider'
                      ? 'Continue'
                      : 'Sign In'}
          </button>

          {tab === 'patient' ? (
            <div style={{ textAlign: 'center', marginTop: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {mode === 'signin' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('otp');
                      setErrorMsg('');
                      setNoticeMsg('');
                    }}
                    style={{ background: 'none', border: 'none', padding: 0, fontSize: '0.8rem', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    Sign in with an emailed link instead
                  </button>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setErrorMsg('');
                        setNoticeMsg('');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: 'var(--brand-cyan-500)',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Create an account
                    </button>
                  </div>
                </>
              )}

              {mode !== 'signin' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg('');
                    setNoticeMsg('');
                  }}
                  style={{ background: 'none', border: 'none', padding: 0, fontSize: '0.82rem', color: 'var(--brand-cyan-500)', fontWeight: 600, cursor: 'pointer' }}
                >
                  Back to Sign In
                </button>
              )}
            </div>
          ) : (
            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.9rem', marginBottom: 0 }}>
              Don&apos;t have an account?{' '}
              <Link
                to="/for-dermatologists"
                onClick={closeLoginModal}
                style={{ color: 'var(--brand-cyan-500)', fontWeight: 600, textDecoration: 'none' }}
              >
                Sign up here
              </Link>
            </p>
          )}
        </form>
      </div>
    </div>
  );
};
