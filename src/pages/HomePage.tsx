import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What does my result mean?',
    answer:
      'Your result is a clinical impression from a triage review by a licensed healthcare professional. It provides guidance and next steps, not a definitive medical conclusion or a substitute for an in-person clinical examination.'
  },
  {
    question: 'Who reviews my submission?',
    answer:
      'Licensed healthcare professionals trained to evaluate skin concerns. Every submission is reviewed by a real person following a consistent clinical checklist.'
  },
  {
    question: 'How fast will I hear back?',
    answer:
      "Most submissions are reviewed within a few business days. You'll receive an email with your results, and you can also log in at any time to check your status using your unique Request ID."
  },
  {
    question: 'What photos should I upload?',
    answer:
      '2–3 clear, well-lit photos of your skin concern from different angles. Close-ups in natural lighting work best.'
  },
  {
    question: "What if I can't afford care?",
    answer:
      'We can help point you to low-cost pathways and community resources. Cost should never prevent you from understanding your next steps.'
  },
  {
    question: 'Is my information private?',
    answer:
      'Yes. Your submission data is stored securely with encryption and accessed only by authorized licensed reviewers. We take your privacy seriously.'
  }
];

export const HomePage: React.FC = () => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);

  useEffect(() => {
    document.title = 'Skin Triage - Spot Early, Live Fully';
  }, []);

  const toggleFaq = (idx: number) => {
    setOpenFaqIdx((prev) => (prev === idx ? null : idx));
  };

  return (
    <SiteLayout>
      {/* HERO SECTION */}
      <section className="hero-large-bg-section">
        <div className="hero-large-bg-overlay" />
        <div className="container hero-large-content-wrapper" style={{ maxWidth: '960px' }}>
          <div className="hero-large-text">
            <h1 className="hero-large-title hero-cursive-title">Spot Early, Live Fully</h1>

            <p className="hero-large-desc">
              Upload 2–3 photos of a skin concern — like a mole or a changing spot — from a few angles, and a licensed
              healthcare professional will review them and tell you the right next step. Early detection matters: many
              concerns have more options when they&apos;re looked at sooner.
            </p>

            <div className="hero-cta-group" style={{ justifyContent: 'center' }}>
              <Link to="/submit" className="btn-primary" style={{ padding: '0.9rem 2rem', fontSize: '1rem' }}>
                <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                Start a Submission
              </Link>

              <a href="#how-it-works" className="btn-secondary" style={{ padding: '0.9rem 1.6rem', fontSize: '0.95rem' }}>
                How It Works
              </a>
            </div>
          </div>

          <div className="hero-trust-bar">
            <div className="hero-trust-cell">
              <div className="hero-trust-icon">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <span>Reviewed by licensed professionals</span>
            </div>
            <div className="hero-trust-cell">
              <div className="hero-trust-icon">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <span>Private &amp; encrypted</span>
            </div>
            <div className="hero-trust-cell">
              <div className="hero-trust-icon">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <span>Clear next steps</span>
            </div>
          </div>

          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: '1.35rem auto 0', lineHeight: 1.6, maxWidth: '600px' }}>
            With Skin Triage, a licensed healthcare professional personally reviews your photos — real clinical judgment,
            not just pattern-matching software.
          </p>
        </div>
      </section>

      {/* MISSION & ENGAGEMENT METRICS */}
      <section className="mission-split-section" id="mission">
        <div className="container mission-grid">
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
              <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
              </svg>
            </div>
            <h2 className="section-title">Our Mission: No One Should Ever Die from Skin Concerns</h2>
            <p style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '1.5rem' }}>
              We believe early detection, expert review, and accessible care can help people get to the right next step
              sooner.
            </p>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '1.5rem' }}>
              <strong style={{ color: 'var(--brand-navy-900)' }}>Uncertainty leads to waiting. Waiting can limit options.</strong>{' '}
              We created Skin Triage to remove that barrier.
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', alignItems: 'center' }}>
              <Link to="/about" className="btn-secondary">
                Learn More About Our Mission →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* THE FACTS ABOUT SKIN CONCERNS */}
      <section className="clinical-facts-section" id="facts">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">The Facts About Skin Concerns</h2>
            <p className="section-subtitle">
              Not sure whether a spot is worth worrying about? A licensed professional will review it and tell you what to
              do next.
            </p>
          </div>

          <div className="clinical-cases-grid">
            <article className="clinical-case-card">
              <div className="case-image-wrapper">
                <img src="/assets/melanoma.jpg" alt="Example photo of melanoma on the skin" />
              </div>
              <div className="case-body">
                <span className="case-badge melanoma">Melanoma</span>
                <h3 className="case-title">Melanoma</h3>
                <p className="case-desc">
                  Melanoma is a serious and potentially life-threatening type of skin concerns that requires early
                  detection for effective treatment.
                </p>
              </div>
            </article>

            <article className="clinical-case-card">
              <div className="case-image-wrapper">
                <img src="/assets/basal.jpg" alt="Example photo of basal cell carcinoma on the skin" />
              </div>
              <div className="case-body">
                <span className="case-badge bcc">Basal Cell Carcinoma</span>
                <h3 className="case-title">Basal Cell Carcinoma</h3>
                <p className="case-desc">
                  Most Basal Cell Carcinomas (BCC&apos;s) appear on the skin in places exposed to ultraviolet (UV) radiation.
                  BCC&apos;s have some typical characteristics, but appearance varies widely, and a medical professional should
                  assess any suspicious skin growths or abnormalities.
                </p>
              </div>
            </article>

            <article className="clinical-case-card">
              <div className="case-image-wrapper">
                <img src="/assets/squamous.png" alt="Example photo of squamous cell carcinoma on the skin" />
              </div>
              <div className="case-body">
                <span className="case-badge scc">Squamous Cell Carcinoma</span>
                <h3 className="case-title">Squamous Cell Carcinoma</h3>
                <p className="case-desc">
                  Many Squamous Cell Skin Concerns (SCSC&apos;s) appear as wounds that never heal. They usually grow
                  relatively slowly and may look red, scaly, crater-like, ulcerated, or bumpy.
                </p>
              </div>
            </article>
          </div>

          {/* 4 Core Statistics */}
          <div className="stats-banner">
            <div className="stats-grid">
              <div className="stat-item">
                <div className="stat-value urgent">1 in 5</div>
                <div className="stat-label">Americans will develop skin concerns by age 70</div>
              </div>
              <div className="stat-item">
                <div className="stat-value urgent">2+/hr</div>
                <div className="stat-label">More than 2 people die from skin concerns every hour in the U.S.</div>
              </div>
              <div className="stat-item">
                <div className="stat-value highlight">2×</div>
                <div className="stat-label">5 or more sunburns can double your risk of melanoma</div>
              </div>
              <div className="stat-item">
                <div className="stat-value highlight">~99%</div>
                <div className="stat-label">5-year survival rate when melanoma is found before it spreads</div>
              </div>
            </div>
            <p className="stats-source">Sources: Skin Concerns Foundation; American Cancer Society.</p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="container" id="how-it-works" style={{ paddingTop: '5.5rem', paddingBottom: '5.5rem' }}>
        <div className="section-header">
          <h2 className="section-title">How It Works</h2>
          <p className="section-subtitle">Three simple steps to get expert guidance on your skin concern.</p>
        </div>

        <div className="steps-grid">
          <div className="step-card">
            <span className="step-number">01</span>
            <div className="step-icon-wrapper">
              <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
            </div>
            <h3>1. Take Photos</h3>
            <p>2–3 clear, well-lit photos of the area from different angles.</p>
            <div className="step-highlight">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Natural daylight works best
            </div>
          </div>

          <div className="step-card">
            <span className="step-number">02</span>
            <div className="step-icon-wrapper">
              <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <h3>2. Submit Securely</h3>
            <p>Fill out a short form and upload your photos. Quick and private.</p>
            <div className="step-highlight">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Quick and private
            </div>
          </div>

          <div className="step-card">
            <span className="step-number">03</span>
            <div className="step-icon-wrapper">
              <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="19" y1="8" x2="19" y2="14" />
                <line x1="22" y1="11" x2="16" y2="11" />
              </svg>
            </div>
            <h3>3. Human Review</h3>
            <p>Licensed clinicians review your submission and send you guidance.</p>
            <div className="step-highlight">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Human clinical judgment
            </div>
          </div>
        </div>

        <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1rem 1.5rem', maxWidth: '820px', margin: '2.5rem auto 0 auto', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <svg aria-hidden="true" width="22" height="22" color="var(--brand-teal-500)" style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
            This is a triage review to help you decide your next step. It provides a clinical impression, not a definitive
            medical conclusion.
          </p>
        </div>
      </section>

      {/* MORE OPTIONS WHEN YOU ACT EARLY */}
      <section style={{ padding: '5rem 0', background: 'var(--bg-subtle)', borderTop: '1px solid var(--border-light)', borderBottom: '1px solid var(--border-light)' }}>
        <div className="container" style={{ textAlign: 'center', maxWidth: '960px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', marginBottom: '0.85rem' }}>
            <svg aria-hidden="true" width="26" height="26" color="var(--brand-teal-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
            <h2 className="section-title" style={{ margin: 0 }}>More Options When You Act Early</h2>
          </div>
          <p style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', lineHeight: 1.7, maxWidth: '720px', margin: '0 auto' }}>
            When skin concerns are found early, more treatment options are often available. Your reviewing clinician can
            walk you through the options that may apply to your situation.
          </p>

          <div className="early-act-highlights">
            <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1.25rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', boxShadow: 'var(--shadow-sm)' }}>
              <svg aria-hidden="true" width="18" height="18" color="var(--brand-teal-500)" style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
              </svg>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--brand-navy-900)', textAlign: 'left' }}>
                Earlier action can mean simpler options
              </span>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1.25rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', boxShadow: 'var(--shadow-sm)' }}>
              <svg aria-hidden="true" width="18" height="18" color="var(--brand-teal-500)" style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
              </svg>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--brand-navy-900)', textAlign: 'left' }}>
                Reduce uncertainty with expert review
              </span>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1.25rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.6rem', boxShadow: 'var(--shadow-sm)' }}>
              <svg aria-hidden="true" width="18" height="18" color="var(--brand-teal-500)" style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
              </svg>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--brand-navy-900)', textAlign: 'left' }}>
                Get a plan for what to do next
              </span>
            </div>
          </div>

          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
            Results vary by individual. Treatment eligibility is determined by a licensed healthcare provider.
          </p>
        </div>
      </section>

      {/* EARLY DETECTION IS EVERYTHING */}
      <section style={{ padding: '5.5rem 0', background: '#FFFFFF' }}>
        <div className="container early-detection-grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1rem' }}>
              <svg aria-hidden="true" width="26" height="26" color="var(--brand-teal-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <h2 className="section-title" style={{ margin: 0 }}>Early Detection Is Everything</h2>
            </div>
            <p style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '1.5rem' }}>
              Small changes can mean big differences. If you&apos;ve noticed a new spot or a change, don&apos;t wait—submitting
              now can help you decide the right next step. The longer a concerning spot goes unchecked, the fewer options
              may be available.
            </p>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.95rem', fontWeight: 500, color: 'var(--brand-navy-900)' }}>
                <svg aria-hidden="true" width="18" height="18" color="#0086E6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
                <span>New or changing spot</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.95rem', fontWeight: 500, color: 'var(--brand-navy-900)' }}>
                <svg aria-hidden="true" width="18" height="18" color="#0086E6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
                <span>Not healing as expected</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.95rem', fontWeight: 500, color: 'var(--brand-navy-900)' }}>
                <svg aria-hidden="true" width="18" height="18" color="#0086E6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
                <span>Changing color, shape, or texture</span>
              </li>
            </ul>
          </div>

          <div style={{ background: '#F4F8FB', border: '1px solid #DCEBFA', borderRadius: '20px', padding: '3.25rem 2rem', textAlign: 'center', boxShadow: '0 10px 28px rgba(2, 56, 85, 0.06)' }}>
            <div style={{ width: '60px', height: '60px', margin: '0 auto 1.15rem auto', borderRadius: '50%', background: '#FFFFFF', border: '1px solid #DCEBFA', color: '#0077CC', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
            <h3 style={{ fontSize: '1.35rem', color: 'var(--brand-navy-900)', marginBottom: '0.5rem' }}>
              Notice it. Snap it. Submit it.
            </h3>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', margin: 0 }}>
              Acting early gives you more options.
            </p>
          </div>
        </div>
      </section>

      {/* COST SHOULDN'T STOP YOU FROM KNOWING */}
      <section className="affordability-section" id="affordability">
        <div className="container">
          <div className="section-header" style={{ marginBottom: '2rem' }}>
            <h2 className="section-title">Cost Shouldn’t Stop You from Knowing</h2>
            <p className="section-subtitle">
              Everyone deserves clarity about their health. If cost is a concern, we can help you understand low-cost
              pathways, community resources, and what steps truly matter first.
            </p>
          </div>

          <div className="early-act-highlights" style={{ marginTop: 0, marginBottom: 0 }}>
            <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1.25rem 1rem', display: 'flex', alignItems: 'center', gap: '0.65rem', boxShadow: 'var(--shadow-sm)' }}>
              <svg aria-hidden="true" width="18" height="18" color="var(--brand-teal-500)" style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="10" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--brand-navy-900)', textAlign: 'left' }}>
                Low-cost pathways and community resources
              </span>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1.25rem 1rem', display: 'flex', alignItems: 'center', gap: '0.65rem', boxShadow: 'var(--shadow-sm)' }}>
              <svg aria-hidden="true" width="18" height="18" color="var(--brand-teal-500)" style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="10" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--brand-navy-900)', textAlign: 'left' }}>
                Guidance on what matters most to address first
              </span>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-md)', padding: '1.25rem 1rem', display: 'flex', alignItems: 'center', gap: '0.65rem', boxShadow: 'var(--shadow-sm)' }}>
              <svg aria-hidden="true" width="18" height="18" color="var(--brand-teal-500)" style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="10" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--brand-navy-900)', textAlign: 'left' }}>
                We&apos;ll help you understand next steps even if budget is tight
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* REVIEWED BY LICENSED PROFESSIONALS */}
      <section className="clinical-judgment-section">
        <div className="container clinical-judgment-grid">
          <div className="clinical-judgment-content-col">
            <h2 className="section-title">Reviewed by Licensed Professionals</h2>
            <p style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: '1.5rem' }}>
              Your submission is reviewed by a licensed dermatology provider licensed in your state, who applies clinical
              judgment — a human read, not just pattern-matching software.
            </p>
            <ul style={{ listStyle: 'none', display: 'inline-flex', flexDirection: 'column', gap: '0.85rem', margin: '0 auto 2rem', textAlign: 'left' }}>
              <li style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', fontSize: '0.95rem', color: 'var(--brand-navy-900)' }}>
                <svg aria-hidden="true" width="20" height="20" color="#0077CC" style={{ flexShrink: 0, marginTop: '2px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Human clinical judgment, not just an algorithm</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', fontSize: '0.95rem', color: 'var(--brand-navy-900)' }}>
                <svg aria-hidden="true" width="20" height="20" color="#0077CC" style={{ flexShrink: 0, marginTop: '2px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Licensed professionals review your submission</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', fontSize: '0.95rem', color: 'var(--brand-navy-900)' }}>
                <svg aria-hidden="true" width="20" height="20" color="#0077CC" style={{ flexShrink: 0, marginTop: '2px' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Clear guidance and next steps you can act on</span>
              </li>
            </ul>

            <details
              className="reviewer-details-accordion"
              style={{
                maxWidth: '520px',
                margin: '0 auto 1.75rem',
                textAlign: 'left',
                background: '#FFFFFF',
                border: '1px solid var(--border-light)',
                borderRadius: '12px',
                padding: '0.9rem 1.15rem',
                boxShadow: '0 2px 10px rgba(2, 56, 85, 0.04)'
              }}
            >
              <summary
                style={{
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: '0.925rem',
                  color: 'var(--brand-navy-900)',
                  listStyle: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <span>Who reviews my submission?</span>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </summary>
              <ul
                style={{
                  listStyle: 'none',
                  marginTop: '0.75rem',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid var(--border-light)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  fontSize: '0.9rem',
                  color: 'var(--text-secondary)'
                }}
              >
                <li>• Licensed healthcare professionals</li>
                <li>• Trained to evaluate skin concerns</li>
                <li>• Follow a consistent review checklist</li>
              </ul>
            </details>

            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', alignItems: 'center' }}>
              <Link to="/about" className="btn-secondary">
                Learn More About Our Mission →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* READY TO GET STARTED */}
      <section className="final-consult-section">
        <div className="container">
          <div className="final-consult-card">
            <h2>Ready to Get Started?</h2>
            <p style={{ marginBottom: '1.25rem' }}>Here&apos;s what you&apos;ll need:</p>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                maxWidth: '500px',
                margin: '0 auto 2rem auto',
                textAlign: 'left',
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.18)',
                borderRadius: '14px',
                padding: '1.35rem 1.5rem',
                fontSize: '0.95rem',
                color: '#FFFFFF'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#93C5FD" strokeWidth="2" style={{ flexShrink: 0 }}>
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
                <span>2–3 clear photos of the area from different angles</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#93C5FD" strokeWidth="2" style={{ flexShrink: 0 }}>
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
                <span>Basic health info (age, sun history)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#93C5FD" strokeWidth="2" style={{ flexShrink: 0 }}>
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <span>An email for your results</span>
              </div>
            </div>

            <div className="final-cta-buttons">
              <Link
                to="/submit"
                className="btn-primary"
                style={{ padding: '0.95rem 2.25rem', fontSize: '1rem', background: '#FFFFFF', color: '#023855', borderColor: '#FFFFFF' }}
              >
                Start a Submission
              </Link>
              <Link
                to="/contact"
                className="btn-secondary"
                style={{ padding: '0.95rem 1.75rem', fontSize: '1rem', background: 'transparent', borderColor: 'rgba(255,255,255,0.55)', color: '#FFFFFF' }}
              >
                Contact Support
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FREQUENTLY ASKED QUESTIONS */}
      <section className="faq-section" id="faq">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Frequently Asked Questions</h2>
            <p className="section-subtitle">
              Everything you need to know about our triage scope, licensed reviewers, turnaround times, and data security.
            </p>
          </div>

          <div className="faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.question} className={`faq-item ${isOpen ? 'active' : ''}`}>
                  <button
                    className="faq-button"
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleFaq(idx)}
                  >
                    <span>{item.question}</span>
                    <svg className="faq-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                  <div className="faq-answer">
                    <p>{item.answer}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
};
