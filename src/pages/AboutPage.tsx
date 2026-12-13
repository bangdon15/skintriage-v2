import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout';

const CheckIcon: React.FC = () => (
  <svg
    aria-hidden="true"
    width="18"
    height="18"
    color="var(--brand-cyan-500)"
    style={{ flexShrink: 0, marginTop: '2px' }}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const AboutPage: React.FC = () => {
  useEffect(() => {
    document.title = 'About Us - Skin Triage';
  }, []);

  return (
    <SiteLayout>
      {/* 1. Hero (#mission) */}
      <section id="mission" className="hero-large-bg-section">
        <div className="container hero-large-content-wrapper" style={{ maxWidth: '980px' }}>
          <div className="hero-large-text">
            <h1 className="hero-large-title" style={{ fontSize: 'clamp(2.5rem, 4.8vw, 3.75rem)', lineHeight: 1.1 }}>
              Our Mission: No One Should<br />Ever Die from Skin Concerns
            </h1>
            <p className="hero-large-desc">
              We believe early detection, expert review, and accessible care can change outcomes — and save lives.
            </p>
            <div className="hero-cta-group" style={{ justifyContent: 'center' }}>
              <Link to="/submit" className="btn-primary" style={{ padding: '0.9rem 2rem', fontSize: '1rem' }}>
                Start a Submission
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Stage Determines Survival */}
      <section className="about-band-muted">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <div className="about-heading-row">
            <svg aria-hidden="true" width="24" height="24" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <h2>Stage Determines Survival</h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '560px', margin: '0 auto 2rem', fontSize: '1rem' }}>
            When melanoma is found early (localized), 5-year survival is dramatically higher than when it spreads.
          </p>
          <div className="about-stat-grid-2">
            <div className="about-stat-card">
              <p className="about-stat-num">~100%</p>
              <p className="about-stat-label">5-year survival when localized</p>
            </div>
            <div className="about-stat-card danger">
              <p className="about-stat-num">~34.6%</p>
              <p className="about-stat-label">5-year survival when distant</p>
            </div>
          </div>
          <p className="about-source">Source: National Cancer Institute SEER data (2015–2021).</p>
        </div>
      </section>

      {/* 3. Why This Matters */}
      <section className="about-band">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <div className="about-heading-row">
            <svg aria-hidden="true" width="24" height="24" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
            <h2>Why This Matters</h2>
          </div>
          <div style={{ color: 'var(--text-secondary)', lineHeight: 1.7, maxWidth: '620px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p>
              Skin concerns are among the most common health issues — yet when detected early, many forms are highly treatable.
            </p>
            <p>
              Too often, people delay evaluation because they are unsure, busy, worried about cost, or unsure where to start.
            </p>
            <div style={{ padding: '0.75rem 0', color: 'var(--text-primary)', fontWeight: 600 }}>
              <p style={{ margin: '0 0 0.25rem' }}>Uncertainty leads to waiting.</p>
              <p style={{ margin: 0 }}>Waiting can limit options.</p>
            </div>
            <p>We created Skin Triage to remove that barrier.</p>
          </div>

          <div style={{ maxWidth: '440px', margin: '2.5rem auto 0' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--brand-navy-900)', marginBottom: '0.75rem' }}>
              Most melanomas are caught early — but not all.
            </h3>
            <div className="about-stat-card">
              <p className="about-stat-num">~77%</p>
              <p className="about-stat-label">
                of melanomas are identified at a localized stage, where outcomes are strongest
              </p>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.85rem' }}>
              Our mission is to push that number higher by reducing delays in evaluation.
            </p>
            <p className="about-source">Source: SEER Program.</p>
          </div>
        </div>
      </section>

      {/* 4. Deaths Are Declining — But Cases Are Rising */}
      <section className="about-band-muted">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <div className="about-heading-row">
            <svg aria-hidden="true" width="24" height="24" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
              <polyline points="17 6 23 6 23 12" />
            </svg>
            <h2>Deaths Are Declining — But Cases Are Rising</h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '560px', margin: '0 auto 2rem', fontSize: '1rem' }}>
            Since 2014, melanoma death rates have declined by about{' '}
            <strong style={{ color: 'var(--text-primary)' }}>2.8% per year</strong>, while incidence has continued to rise by about{' '}
            <strong style={{ color: 'var(--text-primary)' }}>1.2% per year</strong>.
          </p>
          <div className="about-stat-grid-2">
            <div className="about-stat-card">
              <p className="about-stat-num">↓ 2.8%</p>
              <p className="about-stat-label">Death rate decline/year</p>
            </div>
            <div className="about-stat-card danger">
              <p className="about-stat-num">↑ 1.2%</p>
              <p className="about-stat-label">Incidence rate rise/year</p>
            </div>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '1.5rem', maxWidth: '520px', marginLeft: 'auto', marginRight: 'auto' }}>
            Improved treatments are helping — but early detection remains the most scalable way to reduce deaths.
          </p>
          <p className="about-source">Source: SEER trend data (2013–2023).</p>
        </div>
      </section>

      {/* 5. How We're Changing the Process (#approach) */}
      <section id="approach" className="about-band">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <div className="about-heading-row">
            <svg aria-hidden="true" width="24" height="24" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <h2>How We&apos;re Changing the Process</h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '620px', margin: '0 auto 0.9rem', lineHeight: 1.7 }}>
            Skin Triage makes it simple to take action early.
          </p>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '620px', margin: '0 auto', lineHeight: 1.7 }}>
            Instead of guessing or relying solely on automated tools, your submission is reviewed by licensed
            healthcare professionals who apply clinical judgment and experience.
          </p>

          <div className="about-check-grid">
            <div className="about-check-item">
              <CheckIcon />
              <span>Early-access triage</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>Human review</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>Clear next-step guidance</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>A pathway toward appropriate treatment options</span>
            </div>
          </div>

          <p style={{ color: 'var(--text-secondary)', maxWidth: '620px', margin: '0 auto 1.5rem', lineHeight: 1.7 }}>
            Our goal is clarity — so you can act with confidence.
          </p>
          <Link to="/submit" className="btn-primary">
            Start a Submission →
          </Link>
        </div>
      </section>

      {/* 6. Expanding Treatment Possibilities */}
      <section className="about-band-muted">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <div className="about-heading-row">
            <svg aria-hidden="true" width="24" height="24" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4" />
              <path d="M12 16h.01" />
            </svg>
            <h2>Expanding Treatment Possibilities</h2>
          </div>
          <div style={{ color: 'var(--text-secondary)', lineHeight: 1.7, maxWidth: '620px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p>
              When detected early, some skin concerns may qualify for non-invasive treatment options — including
              approaches such as radiation therapy for eligible patients.
            </p>
            <p>While not every condition qualifies, earlier evaluation can expand potential treatment pathways.</p>
            <p>
              Skin Triage exists to help patients understand their next step — not to replace medical care, but to guide
              them toward it sooner.
            </p>
          </div>

          <div style={{ maxWidth: '520px', margin: '2.5rem auto 0' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--brand-navy-900)', marginBottom: '0.75rem' }}>
              Non-invasive options can be highly effective for eligible early cases.
            </h3>
            <div className="about-stat-card">
              <p className="about-stat-num">&gt;99%</p>
              <p className="about-stat-label">
                Local control in a large multi-institutional study of early-stage non-melanoma skin concerns treated with
                image-guided superficial radiation therapy, with approximately 99.6% control at 5 years among
                longer-followed cases.
              </p>
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.75rem' }}>
              Treatment eligibility depends on clinical evaluation.
            </p>
            <p className="about-source">Source: Multi-institutional IG-SRT study data.</p>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '1.5rem' }}>
            Treatment eligibility is determined by a licensed healthcare provider. Results vary by individual.
          </p>
        </div>
      </section>

      {/* 7. Access Shouldn't Determine Outcomes (#access) */}
      <section id="access" className="about-band">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <div className="about-heading-row">
            <svg aria-hidden="true" width="24" height="24" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <h2>Access Shouldn&apos;t Determine Outcomes</h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '620px', margin: '0 auto', lineHeight: 1.7 }}>
            No one should delay evaluation because of cost, uncertainty, or lack of immediate access. We provide
            resources for everyone—regardless of their financial means—because early detection should never be a privilege.
          </p>

          <div className="about-check-grid">
            <div className="about-check-item">
              <CheckIcon />
              <span>Mobile-friendly</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>Fast and private</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>Guidance even if budget is limited</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>Help understanding low-cost and community options</span>
            </div>
          </div>

          <p style={{ color: 'var(--text-primary)', fontWeight: 600, marginBottom: '2.5rem' }}>
            Healthcare should be proactive — not reactive.
          </p>

          <div style={{ maxWidth: '500px', margin: '0 auto' }}>
            <div className="about-heading-row" style={{ marginBottom: '0.75rem' }}>
              <svg aria-hidden="true" width="20" height="20" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--brand-navy-900)', margin: 0 }}>
                Dermatology access is uneven.
              </h3>
            </div>
            <div className="about-stat-card">
              <p className="about-stat-num">68.6%</p>
              <p className="about-stat-label">
                of U.S. counties had no dermatologist, with rural dermatologist density near zero compared to
                metropolitan areas
              </p>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.85rem' }}>
              Fast triage pathways can help bridge that gap — and that&apos;s exactly what we specialize in.
            </p>
            <p className="about-source">Source: JAMA Dermatology workforce analysis.</p>
          </div>
        </div>
      </section>

      {/* 8. Delayed Detection Costs Lives */}
      <section className="about-band-muted">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.85rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.6rem' }}>
            Delayed Detection Costs Lives
          </h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '560px', margin: '0 auto 2rem' }}>
            CDC data shows distant-stage melanoma cases occur at significantly different rates across communities.
          </p>
          <div className="about-stat-grid-2" style={{ marginBottom: '1.25rem' }}>
            <div className="about-stat-card danger">
              <p className="about-stat-num">~16%</p>
              <p className="about-stat-label">Distant-stage melanoma cases among non-Hispanic Black patients</p>
            </div>
            <div className="about-stat-card">
              <p className="about-stat-num">~5%</p>
              <p className="about-stat-label">Distant-stage melanoma cases among non-Hispanic White patients</p>
            </div>
          </div>
          <div className="about-stat-grid-2">
            <div className="about-stat-card danger">
              <p className="about-stat-num">66.2%</p>
              <p className="about-stat-label">Overall 5-year survival (non-Hispanic Black)</p>
            </div>
            <div className="about-stat-card">
              <p className="about-stat-num">90.1%</p>
              <p className="about-stat-label">Overall 5-year survival (non-Hispanic White)</p>
            </div>
          </div>
          <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '1.5rem' }}>
            Access and early evaluation matter
          </p>
          <p className="about-source">Source: CDC U.S. Cancer Statistics.</p>
        </div>
      </section>

      {/* 9. Human Review. Real Accountability. (#human-review) */}
      <section id="human-review" className="about-band">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <div className="about-heading-row">
            <svg aria-hidden="true" width="24" height="24" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <polyline points="16 11 18 13 22 9" />
            </svg>
            <h2>Human Review. Real Accountability.</h2>
          </div>
          <div style={{ color: 'var(--text-secondary)', lineHeight: 1.7, maxWidth: '600px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <p>Many online tools rely solely on artificial intelligence and disclaim responsibility for accuracy.</p>
            <p>Skin Triage includes licensed healthcare professionals in the review process.</p>
            <p style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              Technology can assist — but clinical judgment matters. That human layer is what sets us apart.
            </p>
          </div>

          <div className="about-pillars-4">
            <div className="about-pillar-card">
              <svg aria-hidden="true" width="28" height="28" color="var(--brand-cyan-500)" style={{ margin: '0 auto 0.75rem' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Licensed reviewers
              </p>
            </div>
            <div className="about-pillar-card">
              <svg aria-hidden="true" width="28" height="28" color="var(--brand-cyan-500)" style={{ margin: '0 auto 0.75rem' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Structured evaluation process
              </p>
            </div>
            <div className="about-pillar-card">
              <svg aria-hidden="true" width="28" height="28" color="var(--brand-cyan-500)" style={{ margin: '0 auto 0.75rem' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Clear communication
              </p>
            </div>
            <div className="about-pillar-card">
              <svg aria-hidden="true" width="28" height="28" color="var(--brand-cyan-500)" style={{ margin: '0 auto 0.75rem' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                Focus on early action
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 10. The Scale of Skin Concerns in the U.S. */}
      <section className="about-band-muted">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <div className="about-heading-row">
            <svg aria-hidden="true" width="24" height="24" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <h2>The Scale of Skin Concerns in the U.S.</h2>
          </div>
          <div className="about-stat-grid-2" style={{ maxWidth: '600px', marginTop: '1.5rem' }}>
            <div className="about-stat-card">
              <p className="about-stat-num">~104,960</p>
              <p className="about-stat-label">New melanoma cases projected in 2025</p>
            </div>
            <div className="about-stat-card danger">
              <p className="about-stat-num">~8,430</p>
              <p className="about-stat-label">Melanoma deaths projected in 2025</p>
            </div>
          </div>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '440px', margin: '1.25rem auto 0' }}>
            Non-melanoma skin concerns affect an estimated{' '}
            <strong style={{ color: 'var(--text-primary)' }}>6.1 million</strong> U.S. adults annually.
          </p>
          <p className="about-source">Sources: NCI SEER, CDC estimates.</p>
        </div>
      </section>

      {/* 11. A Future Where Early Detection Is the Standard */}
      <section className="about-band">
        <div className="about-narrow" style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.85rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.75rem' }}>
            A Future Where Early Detection Is the Standard
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>We envision a future where:</p>
          <div className="about-check-grid">
            <div className="about-check-item">
              <CheckIcon />
              <span>Suspicious spots are evaluated quickly</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>Treatment decisions are made early</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>Access barriers are minimized</span>
            </div>
            <div className="about-check-item">
              <CheckIcon />
              <span>Preventable deaths from skin concerns are eliminated</span>
            </div>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Skin Triage is one step toward that future.</p>
        </div>
      </section>

      {/* 12. Take the First Step Today */}
      <section className="about-band-muted">
        <div className="about-narrow">
          <div className="about-cta-card">
            <h2 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--brand-navy-900)', marginBottom: '0.75rem' }}>
              Take the First Step Today
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', lineHeight: 1.65 }}>
              If you&apos;ve noticed a new or changing spot, don&apos;t wait. Early action creates more options.
            </p>
            <Link to="/submit" className="btn-primary" style={{ padding: '0.85rem 2rem', fontSize: '1rem' }}>
              Start a Submission →
            </Link>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
};
