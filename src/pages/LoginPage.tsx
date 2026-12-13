import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, role, loading, signIn, signUp, sendOtp, resetPassword } = useAuth();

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
    document.title = 'Sign In — Skin Triage';
    fetch('/api/admin/mode')
      .then((r) => r.json())
      .then((d) => setDemoModeOn(Boolean(d?.demoMode)))
      .catch(() => setDemoModeOn(false));
  }, []);

  useEffect(() => {
    if (loading || !user || !role) return;
    if (role === 'dermatologist' || role === 'practice_admin') {
      navigate('/provider', { replace: true });
    } else if (role === 'admin') {
      navigate('/admin', { replace: true });
    } else {
      navigate('/my-screenings', { replace: true });
    }
  }, [user, role, loading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'otp') {
        const res = await sendOtp(trimmed);
        if (!res.ok) setErrorMsg(res.error || 'Unable to send sign-in link.');
        else setNoticeMsg(`One-time sign-in link sent to ${trimmed}. Open the link in your email — if you haven't set a password yet, you'll be prompted right away.`);
        return;
      }

      if (mode === 'forgot') {
        const res = await resetPassword(trimmed);
        if (!res.ok) setErrorMsg(res.error || 'Unable to send password reset email.');
        else setNoticeMsg(`Password reset link sent to ${trimmed}. Check your inbox to choose a new password.`);
        return;
      }

      if (mode === 'signup') {
        if (password.length < 8) {
          setErrorMsg('Password must be at least 8 characters.');
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg('Passwords do not match.');
          return;
        }
        const res = await signUp(trimmed, password);
        if (!res.ok) {
          setErrorMsg(res.error || 'Unable to create account.');
          return;
        }
        if (res.needsEmailConfirmation) {
          setNoticeMsg(`Account created! Please click the confirmation link sent to ${trimmed}, then sign in.`);
          setMode('signin');
          setPassword('');
          setConfirmPassword('');
          return;
        }
        navigate('/my-screenings');
        return;
      }

      const lowerEmail = trimmed.toLowerCase();
      if (
        !demoModeOn &&
        (lowerEmail === 'demo-doctor@skintriage.org' || lowerEmail === 'demo-patient@skintriage.org')
      ) {
        setErrorMsg('Demo testing accounts are only available when Demo Mode is ON.');
        return;
      }

      const res = await signIn(trimmed, password);
      if (!res.ok) {
        setErrorMsg(res.error || 'Invalid email or password.');
        return;
      }
      if (tab === 'provider') {
        navigate('/provider');
      } else {
        navigate('/my-screenings');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SiteLayout>
      <main style={{ minHeight: '72vh', background: 'var(--bg-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '3rem 1rem 4.5rem' }}>
        <div style={{ width: '100%', maxWidth: '450px', background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', padding: '2rem', boxShadow: 'var(--shadow-lg)' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
            <img src="/assets/logo.png" alt="Skin Triage" style={{ height: '46px', width: 'auto', marginBottom: '0.6rem' }} />
            <h1 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
              {mode === 'signup' ? 'Create Account' : mode === 'forgot' ? 'Reset Password' : mode === 'otp' ? 'First-Time / Email Link Sign In' : 'Sign In to Skin Triage'}
            </h1>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
              {tab === 'provider'
                ? 'Reviewing clinicians & practice teams'
                : 'Access your private assessments, 3–6 month follow-ups & credits'}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.25rem', background: 'var(--bg-muted)', padding: '0.25rem', borderRadius: 'var(--radius-md)', marginBottom: '1.2rem' }}>
            <button
              type="button"
              onClick={() => { setTab('patient'); setErrorMsg(''); setNoticeMsg(''); }}
              style={{
                padding: '0.58rem 0.75rem', border: 'none', borderRadius: 'var(--radius-sm)', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer',
                background: tab === 'patient' ? '#FFFFFF' : 'transparent',
                color: tab === 'patient' ? 'var(--brand-navy-900)' : 'var(--text-muted)',
                boxShadow: tab === 'patient' ? 'var(--shadow-sm)' : 'none'
              }}
            >
              Individual / Patient
            </button>
            <button
              type="button"
              onClick={() => { setTab('provider'); if (mode === 'signup') setMode('signin'); setErrorMsg(''); setNoticeMsg(''); }}
              style={{
                padding: '0.58rem 0.75rem', border: 'none', borderRadius: 'var(--radius-sm)', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer',
                background: tab === 'provider' ? '#FFFFFF' : 'transparent',
                color: tab === 'provider' ? 'var(--brand-navy-900)' : 'var(--text-muted)',
                boxShadow: tab === 'provider' ? 'var(--shadow-sm)' : 'none'
              }}
            >
              Health Professionals
            </button>
          </div>

          {errorMsg && (
            <p role="alert" style={{ color: '#DC2626', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', padding: '0.6rem 0.8rem', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.85rem' }}>
              {errorMsg}
            </p>
          )}
          {noticeMsg && (
            <div style={{ marginBottom: '0.85rem', padding: '0.75rem 0.9rem', borderRadius: '8px', background: '#F0FDFA', border: '1px solid #99F6E4', color: '#0F766E', fontSize: '0.82rem', lineHeight: 1.5 }}>
              {noticeMsg}
            </div>
          )}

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

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-page-email">Email</label>
              <input
                id="login-page-email"
                type="email"
                className="form-input"
                required
                autoComplete="email"
                placeholder="email used during submission"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {(mode === 'signin' || mode === 'signup') && (
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label" htmlFor="login-page-password">Password</label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setErrorMsg(''); setNoticeMsg(''); }}
                      style={{ background: 'none', border: 'none', padding: 0, fontSize: '0.76rem', color: 'var(--brand-cyan-500)', cursor: 'pointer', fontWeight: 600 }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="login-page-password"
                  type="password"
                  className="form-input"
                  required
                  minLength={mode === 'signup' ? 8 : 6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}

            {mode === 'signup' && (
              <div className="form-group">
                <label className="form-label" htmlFor="login-page-confirm">Confirm Password</label>
                <input
                  id="login-page-confirm"
                  type="password"
                  className="form-input"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '0.8rem', borderRadius: 'var(--radius-md)' }}
            >
              {busy
                ? 'Please wait...'
                : mode === 'signup'
                  ? 'Create Account'
                  : mode === 'otp'
                    ? 'Send Setup / Sign-In Link'
                    : mode === 'forgot'
                      ? 'Send Password Reset Link'
                      : 'Sign In'}
            </button>

            <div style={{ textAlign: 'center', marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {tab === 'patient' && mode === 'signin' && (
                <>
                  <button
                    type="button"
                    onClick={() => { setMode('otp'); setErrorMsg(''); setNoticeMsg(''); }}
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--brand-teal-600)', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Haven&apos;t set a password yet? Email me a 1-click setup link
                  </button>
                  <div>
                    New to Skin Triage?{' '}
                    <button
                      type="button"
                      onClick={() => { setMode('signup'); setErrorMsg(''); setNoticeMsg(''); }}
                      style={{ background: 'none', border: 'none', padding: 0, color: 'var(--brand-cyan-500)', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Create an account
                    </button>
                  </div>
                </>
              )}

              {mode !== 'signin' && (
                <button
                  type="button"
                  onClick={() => { setMode('signin'); setErrorMsg(''); setNoticeMsg(''); }}
                  style={{ background: 'none', border: 'none', padding: 0, color: 'var(--brand-cyan-500)', fontWeight: 600, cursor: 'pointer' }}
                >
                  Back to Sign In
                </button>
              )}

              {tab === 'provider' && (
                <div>
                  Need a provider account?{' '}
                  <Link to="/for-dermatologists" style={{ color: 'var(--brand-cyan-500)', fontWeight: 600 }}>
                    Apply / Onboard here
                  </Link>
                </div>
              )}
            </div>
          </form>
        </div>
      </main>
    </SiteLayout>
  );
};
