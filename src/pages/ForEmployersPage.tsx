import React, { useEffect } from 'react';
import { SiteLayout } from '../components/SiteLayout';

export const ForEmployersPage: React.FC = () => {
  useEffect(() => {
    document.title = 'For Employers - Skin Triage';
  }, []);

  return (
    <SiteLayout>
      {/* 1. Hero */}
      <section className="hero-large-bg-section">
        <div className="container hero-large-content-wrapper" style={{ maxWidth: '896px' }}>
          <div className="hero-large-text">
            <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--brand-cyan-500)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>
              For Employee Wellness Programs
            </p>
            <h1 className="hero-large-title">Empower your employees with early detection.</h1>
            <p className="hero-large-desc">
              Our wellness program offers quick, professional skin checks—up to 10 per year per employee. Simple,
              affordable, and proactive. Show your team you care and help them stay ahead of health risks.
            </p>
            <div className="hero-cta-group" style={{ justifyContent: 'center' }}>
              <a href="mailto:info@skintriage.org" className="btn-primary" style={{ padding: '0.9rem 2rem', fontSize: '1rem' }}>
                Get a Quote →
              </a>
              <a href="mailto:info@skintriage.org" className="btn-secondary" style={{ padding: '0.9rem 1.75rem', fontSize: '1rem' }}>
                Contact Sales
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Why add Skin Triage to your benefits? */}
      <section className="emp-section-muted">
        <div className="container">
          <h2 style={{ fontSize: '1.875rem', fontWeight: 700, textAlign: 'center', color: 'var(--brand-navy-900)', marginBottom: '2.75rem' }}>
            Why add Skin Triage to your benefits?
          </h2>
          <div className="emp-cards-3">
            <div className="emp-benefit-card">
              <div className="emp-icon-circle">
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                </svg>
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.5rem' }}>
                Show You Care
              </h3>
              <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                Proactive health benefits demonstrate your commitment to employee wellbeing beyond the basics.
              </p>
            </div>

            <div className="emp-benefit-card">
              <div className="emp-icon-circle">
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.5rem' }}>
                Early Detection Saves
              </h3>
              <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                Catching concerns early can reduce treatment costs and improve outcomes for your team.
              </p>
            </div>

            <div className="emp-benefit-card">
              <div className="emp-icon-circle">
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.5rem' }}>
                Simple &amp; Measurable
              </h3>
              <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
                Easy enrollment, clear reporting, and measurable engagement across your organization.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. How the program works */}
      <section className="emp-section-white">
        <div className="container">
          <h2 style={{ fontSize: '1.875rem', fontWeight: 700, textAlign: 'center', color: 'var(--brand-navy-900)', marginBottom: '2.75rem' }}>
            How the program works
          </h2>
          <div className="emp-steps-list">
            <div className="emp-step-row">
              <div className="emp-step-icon">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
                  Enroll your company
                </h3>
                <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                  Choose a plan based on team size. We handle the setup and onboarding.
                </p>
              </div>
            </div>

            <div className="emp-step-row">
              <div className="emp-step-icon">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
                  Employees submit checks
                </h3>
                <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                  Each employee gets up to 10 professional skin reviews per year, all from their phone.
                </p>
              </div>
            </div>

            <div className="emp-step-row">
              <div className="emp-step-icon">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.25rem' }}>
                  Expert review &amp; guidance
                </h3>
                <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
                  Licensed professionals review each submission and provide clear, actionable next steps.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Ready to protect your team? */}
      <section className="emp-section-muted">
        <div className="container">
          <div className="emp-cta-card">
            <h2 style={{ fontSize: '1.55rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.75rem' }}>
              Ready to protect your team?
            </h2>
            <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', margin: '0 auto 1.5rem', lineHeight: 1.6 }}>
              Get in touch for pricing, onboarding details, and a custom plan for your organization.
            </p>
            <a href="mailto:info@skintriage.org" className="btn-primary" style={{ padding: '0.9rem 2.25rem', fontSize: '1rem' }}>
              Get a Quote →
            </a>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
};
