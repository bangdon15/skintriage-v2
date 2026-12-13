import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface SiteLayoutProps {
  children: React.ReactNode;
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({ children }) => {
  const location = useLocation();
  const { user, role, creditsRemaining, openLoginModal, signOut } = useAuth();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);

  const [lang, setLang] = useState<'en' | 'es'>(() => {
    const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
    if (match && match[1].endsWith('/es')) return 'es';
    return localStorage.getItem('lang') === 'es' ? 'es' : 'en';
  });

  useEffect(() => {
    setDropdownOpen(false);
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    if (location.hash === '#login') {
      openLoginModal();
    }
  }, [location.hash, openLoginModal]);

  useEffect(() => {
    const closeAll = () => setDropdownOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    };
    const onScroll = () => setStickyVisible(window.scrollY > 140);

    document.addEventListener('click', closeAll);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      document.removeEventListener('click', closeAll);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileDrawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileDrawerOpen]);

  const handleLangToggle = () => {
    const next = lang === 'en' ? 'es' : 'en';
    setLang(next);
    localStorage.setItem('lang', next);
    if (next === 'en') {
      document.cookie = 'googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    } else {
      document.cookie = 'googtrans=/en/es; path=/; max-age=31536000';
      document.cookie = `googtrans=/en/es; path=/; domain=${window.location.hostname}`;
    }
    const combo = document.querySelector<HTMLSelectElement>('.goog-te-combo');
    if (combo) {
      combo.value = next;
      combo.dispatchEvent(new Event('change'));
    } else {
      window.location.reload();
    }
  };

  const path = location.pathname;

  return (
    <>
      <header className="site-header" role="banner">
        <div className="container header-inner">
          <Link to="/" className="brand-link" aria-label="Skin Triage — Spot early. Live fully.">
            <img src="/assets/logo.png" alt="Skin Triage" className="brand-logo-img" />
          </Link>

          <nav className="nav-links" aria-label="Primary Navigation">
            <Link to="/" className={`nav-item ${path === '/' ? 'active' : ''}`}>Home</Link>
            <Link to="/about" className={`nav-item ${path === '/about' ? 'active' : ''}`}>About</Link>

            <div className={`dropdown-wrapper ${dropdownOpen ? 'open' : ''}`} id="prof-dropdown">
              <button
                type="button"
                className="dropdown-trigger"
                aria-haspopup="true"
                aria-expanded={dropdownOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setDropdownOpen(v => !v);
                }}
              >
                Health Professionals
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
              </button>
              <div className="dropdown-flyout" role="menu">
                <Link to="/for-dermatologists" className="dropdown-link" role="menuitem">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                  <div><strong style={{ display: 'block', color: 'var(--brand-navy-900)' }}>For Dermatologists</strong></div>
                </Link>
                <Link to="/for-employers" className="dropdown-link" role="menuitem">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                  <div><strong style={{ display: 'block', color: 'var(--brand-navy-900)' }}>For Employers</strong></div>
                </Link>
              </div>
            </div>

            <Link to="/contact" className={`nav-item ${path === '/contact' ? 'active' : ''}`}>Contact</Link>
          </nav>

          <div className="header-actions">
            {(!user || role === 'patient') && (
              <Link to="/submit" className="btn-primary">Start a Submission</Link>
            )}

            {user ? (
              <>
                {role === 'patient' && (
                  <Link to="/my-screenings" className="btn-secondary" title={user.email || 'My Screenings'}>
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    My Screenings{creditsRemaining > 0 ? ` (${creditsRemaining})` : ''}
                  </Link>
                )}
                {(role === 'dermatologist' || role === 'practice_admin') && (
                  <Link to="/provider" className="btn-primary" title="Dermatologist Dashboard">
                    Dermatologist Dashboard
                  </Link>
                )}
                {role === 'admin' && (
                  <Link to="/admin" className="btn-primary" title="Admin Console">
                    Admin Console
                  </Link>
                )}
                <button type="button" className="btn-ghost" onClick={() => void signOut()} title="Sign out">
                  Sign Out
                </button>
              </>
            ) : (
              <button type="button" className="btn-secondary" onClick={() => openLoginModal()}>
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Log In
              </button>
            )}

            <button
              type="button"
              className="btn-ghost notranslate"
              translate="no"
              onClick={handleLangToggle}
              title="Switch language (English / Español)"
              aria-label="Switch language"
            >
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              <span className="notranslate" translate="no">{lang.toUpperCase()}</span>
            </button>

            <button
              type="button"
              className="mobile-nav-toggle"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open mobile navigation menu"
            >
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
            </button>
          </div>
        </div>
      </header>

      {children}

      <footer className="site-footer" role="contentinfo">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <img src="/assets/logo.png" alt="Skin Triage" style={{ height: '48px', width: 'auto' }} />
              <p>Fast, private skin-spot review by licensed healthcare professionals.</p>
            </div>

            <div className="footer-col">
              <h4>Links</h4>
              <ul className="footer-links">
                <li><Link to="/submit">Start a Submission</Link></li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Legal</h4>
              <ul className="footer-links">
                <li><Link to="/privacy">Privacy Policy</Link></li>
                <li><Link to="/terms">Terms and Conditions</Link></li>
              </ul>
            </div>
          </div>

          <div className="legal-disclaimer-box">
            <p className="legal-emergency-warn">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="rgba(251, 191, 36, 0.18)" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: '0.35rem' }}>
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
              <span>Not for emergency use. If you have a medical emergency, call 911.</span>
            </p>
            <div className="legal-disclaimer-paragraphs">
              <p>Skin Triage LLC is a healthcare technology marketplace that connects individuals seeking dermatological screening with independent licensed healthcare professionals. Skin Triage LLC does not provide medical advice, definitive medical conclusions, or treatment.</p>
              <p>All medical opinions, recommendations, and clinical services are provided solely by independent licensed healthcare providers. Your use of this platform does not create a physician–patient relationship with Skin Triage LLC.</p>
              <p>Any clinical relationship created through Skin Triage is between you and the independent licensed provider who reviews your submission — not with Skin Triage LLC.</p>
              <p>Skin Triage LLC facilitates the secure transmission of user-submitted information, including health-related images and screening data, to participating providers. Skin Triage LLC does not control or supervise medical decisions made by healthcare professionals.</p>
              <p>Dermatological screenings conducted through this platform are based on user-submitted information and images and are not a substitute for an in-person medical examination. Screening results may include false positives or false negatives, and no screening method is 100% accurate. Users are encouraged to seek in-person medical evaluation for any concerning, persistent, or worsening symptoms.</p>
              <p>If you are experiencing a medical emergency, call 911 or seek immediate medical attention.</p>
            </div>
          </div>

          <div className="footer-bottom-bar">
            <span>© 2026 Skin Triage LLC. All rights reserved.</span>
            <span style={{ color: 'var(--brand-navy-900)', fontWeight: 600, fontSize: '0.85rem' }}>Spot Early, Live Fully</span>
          </div>
        </div>
      </footer>

      {/* Mobile App Slide-Out Drawer */}
      <div
        className={`mobile-drawer-overlay ${mobileDrawerOpen ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile Navigation"
        onClick={(e) => { if (e.target === e.currentTarget) setMobileDrawerOpen(false); }}
      >
        <div className="mobile-app-drawer">
          <div className="mobile-drawer-header">
            <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <img src="/assets/logo.png" alt="Skin Triage" style={{ height: '48px', width: 'auto' }} />
            </Link>
            <button type="button" className="modal-close-btn" onClick={() => setMobileDrawerOpen(false)} style={{ position: 'static' }} aria-label="Close menu">
              ✕
            </button>
          </div>
          <div className="mobile-drawer-body">
            <div className="mobile-nav-list">
              <Link to="/" className={`mobile-nav-item ${path === '/' ? 'active' : ''}`}>Home</Link>
              <Link to="/about" className={`mobile-nav-item ${path === '/about' ? 'active' : ''}`}>About</Link>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', padding: '0.75rem 0.75rem 0.25rem' }}>
                Health Professionals
              </div>
              <Link to="/for-dermatologists" className={`mobile-nav-item ${path === '/for-dermatologists' ? 'active' : ''}`}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--brand-cyan-500)" strokeWidth="2"><path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/></svg>
                For Dermatologists
              </Link>
              <Link to="/for-employers" className={`mobile-nav-item ${path === '/for-employers' ? 'active' : ''}`}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--brand-cyan-500)" strokeWidth="2"><rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                For Employers
              </Link>
              <Link to="/contact" className={`mobile-nav-item ${path === '/contact' ? 'active' : ''}`}>Contact</Link>
            </div>

            {user ? (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                {role === 'patient' && (
                  <Link
                    to="/my-screenings"
                    className="btn-secondary"
                    onClick={() => setMobileDrawerOpen(false)}
                    style={{ padding: '0.55rem 1rem', fontSize: '0.875rem' }}
                  >
                    My Screenings{creditsRemaining > 0 ? ` (${creditsRemaining})` : ''}
                  </Link>
                )}
                {(role === 'dermatologist' || role === 'practice_admin') && (
                  <Link
                    to="/provider"
                    className="btn-primary"
                    onClick={() => setMobileDrawerOpen(false)}
                    style={{ padding: '0.55rem 1rem', fontSize: '0.875rem' }}
                  >
                    Dermatologist Dashboard
                  </Link>
                )}
                {role === 'admin' && (
                  <Link
                    to="/admin"
                    className="btn-primary"
                    onClick={() => setMobileDrawerOpen(false)}
                    style={{ padding: '0.55rem 1rem', fontSize: '0.875rem' }}
                  >
                    Admin Console
                  </Link>
                )}
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => { setMobileDrawerOpen(false); void signOut(); }}
                  style={{ padding: '0.55rem 0.85rem', fontSize: '0.875rem' }}
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => { setMobileDrawerOpen(false); openLoginModal(); }}
                style={{ alignSelf: 'flex-start', padding: '0.55rem 1rem', fontSize: '0.875rem', marginTop: '0.25rem' }}
              >
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Log In
              </button>
            )}

            {(!user || role === 'patient') && (
              <Link to="/submit" className="btn-primary" style={{ width: '100%', textAlign: 'center', justifyContent: 'center', padding: '0.8rem' }}>
                Start a Submission
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA */}
      <div className={`mobile-sticky-cta-bar ${stickyVisible ? 'visible' : ''}`}>
        <Link to="/submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '0.85rem 1.25rem', fontSize: '0.95rem' }}>
          Start a Submission
        </Link>
      </div>
    </>
  );
};
