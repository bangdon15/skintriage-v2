import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout';

export const ContactPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    document.title = 'Contact Us - Skin Triage';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject || !message.trim()) {
      setFeedback({ text: 'Please fill in all fields.', isError: true });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject,
          message: message.trim()
        })
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.ok) {
        setFeedback({
          text: json.error || 'Unable to send your message right now. Please try again.',
          isError: true
        });
        return;
      }
      setFeedback({
        text: `Message sent to ${json.destination || 'our team'}! We'll get back to you within 1–2 business days.`,
        isError: false
      });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setFeedback({
        text: 'Network error sending your message. Please try again or email support@skintriage.org.',
        isError: true
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SiteLayout>
      {/* 1. Hero */}
      <section className="hero-large-bg-section">
        <div className="container hero-large-content-wrapper">
          <div className="hero-large-text">
            <h1 className="hero-large-title">Contact Skin Triage</h1>
            <p className="hero-large-desc">Have a question? We&apos;re here to help.</p>
            <div className="hero-cta-group" style={{ justifyContent: 'center' }}>
              <Link to="/submit" className="btn-primary" style={{ padding: '0.9rem 2rem', fontSize: '1rem' }}>
                Start a Submission
              </Link>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0 }}>
              For mole and pigmented lesion concerns or new skin issues, please use our secure submission form.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Medical Emergency Notice */}
      <div className="contact-container">
        <div className="contact-notice-box" role="note">
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#D97706"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ flexShrink: 0, marginTop: '2px' }}
          >
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <div>
            <p style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem', margin: '0 0 0.2rem' }}>
              Medical Emergency Notice
            </p>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
              Skin Triage is not for emergencies. If you are experiencing a medical emergency, call 911 or seek
              immediate medical care.
            </p>
          </div>
        </div>

        {/* 3. 4 Contact Channel Cards */}
        <div className="contact-cards-grid">
          <div className="contact-info-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div className="contact-icon-circle">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: 0 }}>
                Patient Support
              </h2>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: '0 0 0.75rem', lineHeight: 1.55 }}>
              Questions about your submission, technical issues, or account access.
            </p>
            <a href="mailto:support@skintriage.org" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--brand-cyan-500)', textDecoration: 'underline' }}>
              support@skintriage.org
            </a>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic', margin: '0.6rem 0 0' }}>
              Please do not include detailed medical information in unsecured email messages.
            </p>
          </div>

          <div className="contact-info-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div className="contact-icon-circle">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
                  <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
                  <circle cx="20" cy="10" r="2" />
                </svg>
              </div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: 0 }}>
                Healthcare Providers
              </h2>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: '0 0 0.75rem', lineHeight: 1.55 }}>
              Dermatologists interested in joining, reviewer inquiries, or clinical partnerships.
            </p>
            <a href="mailto:providers@skintriage.org" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--brand-cyan-500)', textDecoration: 'underline' }}>
              providers@skintriage.org
            </a>
          </div>

          <div className="contact-info-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div className="contact-icon-circle">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              </div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: 0 }}>
                Partnerships &amp; Employers
              </h2>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: '0 0 0.75rem', lineHeight: 1.55 }}>
              Employer wellness programs, organizational partnerships, or media inquiries.
            </p>
            <a href="mailto:partners@skintriage.org" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--brand-cyan-500)', textDecoration: 'underline' }}>
              partners@skintriage.org
            </a>
          </div>

          <div className="contact-info-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div className="contact-icon-circle">
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: 0 }}>
                Privacy &amp; Legal
              </h2>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: '0 0 0.75rem', lineHeight: 1.55 }}>
              Privacy questions, data requests, or compliance inquiries.
            </p>
            <a href="mailto:privacy@skintriage.org" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--brand-cyan-500)', textDecoration: 'underline' }}>
              privacy@skintriage.org
            </a>
          </div>
        </div>

        {/* 4. Send Us a Message Form */}
        <div className="contact-form-card">
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: '0 0 0.45rem' }}>
              Send Us a Message
            </h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: 0 }}>
              This form is for general inquiries only. For medical review of a skin concern, please use our{' '}
              <Link to="/submit" style={{ color: 'var(--brand-cyan-500)', fontWeight: 600, textDecoration: 'underline' }}>
                secure submission form
              </Link>
              .
            </p>
          </div>

          <form id="contact-form" noValidate onSubmit={handleSubmit}>
            <div className="contact-form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="contact-name">Name</label>
                <input
                  type="text"
                  id="contact-name"
                  className="form-input"
                  placeholder="Your name"
                  maxLength={100}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="contact-email">Email</label>
                <input
                  type="email"
                  id="contact-email"
                  className="form-input"
                  placeholder="you@example.com"
                  maxLength={255}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-subject">Subject</label>
              <select
                id="contact-subject"
                className="form-input"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                <option value="" disabled>Select a topic</option>
                <option value="support">Support</option>
                <option value="provider">Provider</option>
                <option value="partnership">Partnership</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="contact-message">Message</label>
              <textarea
                id="contact-message"
                className="form-input"
                rows={5}
                placeholder="How can we help?"
                maxLength={1000}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>

            <button
              type="submit"
              id="contact-submit-btn"
              className="btn-primary"
              disabled={submitting}
              style={{ width: '100%', justifyContent: 'center', padding: '0.85rem' }}
            >
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
              <span>{submitting ? 'Sending…' : 'Send Message'}</span>
            </button>

            {feedback && (
              <p
                id="contact-feedback"
                role="status"
                aria-live="polite"
                style={{
                  margin: '0.9rem 0 0',
                  fontSize: '0.875rem',
                  textAlign: 'center',
                  fontWeight: 600,
                  color: feedback.isError ? '#DC2626' : '#0F766E'
                }}
              >
                {feedback.text}
              </p>
            )}
          </form>
        </div>

        {/* 5. When Will I Hear Back? */}
        <section style={{ textAlign: 'center', maxWidth: '620px', margin: '0 auto 3.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: 'var(--brand-cyan-500)', marginBottom: '0.65rem' }}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: 0 }}>
              When Will I Hear Back?
            </h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65, margin: 0 }}>
            We typically respond to general inquiries within 1–2 business days. Medical submissions are reviewed
            separately through our secure triage system. All private medical information goes directly to the
            healthcare professional.
          </p>
        </section>

        {/* 6. Secure & Private */}
        <section className="contact-privacy-box">
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <svg aria-hidden="true" width="22" height="22" color="var(--brand-cyan-500)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--brand-navy-900)', margin: 0 }}>
              Secure &amp; Private
            </h2>
          </div>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '580px', margin: '0 auto 0.75rem', lineHeight: 1.65 }}>
            Your privacy matters. Skin Triage uses secure systems designed to protect your information. Please avoid
            sharing detailed medical information outside our secure submission portal.
          </p>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', fontStyle: 'italic', maxWidth: '520px', margin: '0 auto' }}>
            Skin Triage is committed to accessible, timely evaluation of skin concerns. Our support team is available to
            assist with non-clinical questions.
          </p>
        </section>
      </div>

      {/* 7. Have a Skin Concern? CTA */}
      <section className="contact-final-cta">
        <div className="contact-final-card">
          <h2>Have a Skin Concern?</h2>
          <p>
            If you&apos;re reaching out about a new or changing spot, the fastest way to get guidance is through our
            secure submission form.
          </p>
          <Link to="/submit" className="btn-primary" style={{ padding: '0.9rem 2rem', fontSize: '1rem' }}>
            Start a Submission →
          </Link>
        </div>
      </section>
    </SiteLayout>
  );
};
