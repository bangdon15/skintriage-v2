import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout';

export const ForDermatologistsPage: React.FC = () => {
  useEffect(() => {
    document.title = 'For Dermatologists - Skin Triage';
  }, []);

  return (
    <SiteLayout>
      {/* 1. Hero */}
      <section className="hero-large-bg-section">
        <div className="container hero-large-content-wrapper" style={{ maxWidth: '896px' }}>
          <div className="hero-large-text">
            <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--brand-cyan-500)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>
              For Dermatologists
            </p>
            <h1 className="hero-large-title">Join a new era of patient engagement.</h1>
            <p className="hero-large-desc">
              Fee-free participation connects your practice with local screening requests. Analyze cases and help end
              users arrange their recommended care.
            </p>
            <div className="hero-cta-group" style={{ justifyContent: 'center' }}>
              <Link to="/contact" className="btn-primary" style={{ padding: '0.9rem 2rem', fontSize: '1rem' }}>
                Get Started
              </Link>
              <a href="mailto:info@skintriage.org" className="btn-secondary" style={{ padding: '0.9rem 1.75rem', fontSize: '1rem' }}>
                Contact Us
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Why partner with Skin Triage? */}
      <section className="derm-section-muted">
        <div className="container">
          <h2 style={{ fontSize: '1.875rem', fontWeight: 700, textAlign: 'center', color: 'var(--brand-navy-900)', marginBottom: '2.75rem' }}>
            Why partner with Skin Triage?
          </h2>
          <div className="derm-cards-3">
            <div className="derm-benefit-card">
              <div className="derm-icon-circle">
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.5rem' }}>
                High-Intent Leads
              </h3>
              <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                Connect with patients who are already motivated to seek care. No cold outreach — they come to you.
              </p>
            </div>

            <div className="derm-benefit-card">
              <div className="derm-icon-circle">
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.5rem' }}>
                Local Visibility
              </h3>
              <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                Be listed as the go-to specialist in your area. Patients are matched to you based on location.
              </p>
            </div>

            <div className="derm-benefit-card">
              <div className="derm-icon-circle">
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                  <polyline points="17 6 23 6 23 12" />
                </svg>
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.5rem' }}>
                More Early Detections
              </h3>
              <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                See cases earlier when treatment is simpler. Better outcomes for patients, better efficiency for your practice.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. How it works for you */}
      <section className="derm-section-white">
        <div className="container">
          <h2 style={{ fontSize: '1.875rem', fontWeight: 700, textAlign: 'center', color: 'var(--brand-navy-900)', marginBottom: '2.75rem' }}>
            How it works for you
          </h2>
          <div className="derm-steps-list">
            <div className="derm-step-row">
              <div className="derm-step-icon">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="20" y1="8" x2="20" y2="14" />
                  <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
                  Register &amp; set up your profile
                </h3>
                <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                  Create your listing with specialty, location, and availability. Takes under 5 minutes.
                </p>
              </div>
            </div>

            <div className="derm-step-row">
              <div className="derm-step-icon">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M9 9h6" />
                  <path d="M9 13h6" />
                  <path d="M9 17h4" />
                </svg>
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
                  Receive triaged cases
                </h3>
                <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                  Review pre-screened submissions from patients in your area through our simple to use dashboard.
                </p>
              </div>
            </div>

            <div className="derm-step-row">
              <div className="derm-step-icon">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                  <path d="m9 16 2 2 4-4" />
                </svg>
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
                  Provide guidance &amp; book appointments
                </h3>
                <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                  Send next-step recommendations and convert qualified leads into booked appointments.
                </p>
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
            <Link to="/contact" className="btn-primary" style={{ padding: '0.9rem 2rem', fontSize: '1rem' }}>
              Join Now →
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Provider Legal Notice */}
      <section className="derm-legal-band">
        <div style={{ maxWidth: '896px', margin: '0 auto', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <p style={{ margin: 0 }}>
            Skin Triage LLC provides a technology platform that facilitates patient-submitted dermatological screening
            requests. Skin Triage LLC does not practice medicine, provide medical services, or interfere with the
            independent clinical judgment of participating healthcare professionals.
          </p>
          <p style={{ margin: 0 }}>
            Participating dermatologists and licensed healthcare professionals are independent providers and are solely
            responsible for their medical opinions, screening assessments, recommendations, and communications with users.
            Nothing on this platform establishes an employment, partnership, agency, or joint venture relationship
            between Skin Triage LLC and any participating provider.
          </p>
          <p style={{ margin: 0 }}>
            Providers acknowledge that dermatological triage conducted through user-submitted images and information is
            inherently limited and may involve false positives or false negatives. Providers remain responsible for
            exercising independent professional judgment and determining when in-person examination, additional testing,
            or follow-up care is clinically appropriate.
          </p>
          <p style={{ margin: 0 }}>
            Skin Triage LLC does not control, supervise, or direct the medical decisions of participating healthcare
            professionals and does not guarantee clinical outcomes.
          </p>
        </div>
      </section>
    </SiteLayout>
  );
};
