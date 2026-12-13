import React, { useEffect } from 'react';
import { LegalLayout } from '../components/LegalLayout';

export const PrivacyPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Privacy Policy - Skin Triage';
  }, []);

  return (
    <LegalLayout>
      <h1>Skin Triage Privacy Policy</h1>
      <p>Last Updated: June 10, 2026</p>
      <p>
        This Privacy Policy explains how Skin Triage, LLC ("Skin Triage," "we," "us," or "our") collects, uses,
        shares, and protects information when you use our website, app, and related services (the "Services").
        This page is provided for transparency. Final, authoritative policy language is reviewed by counsel and may be updated periodically.
      </p>

      <h2>1. Information We Collect</h2>
      <p>
        We collect information you provide directly when you create an account, submit photos and health information
        for review, contact support, or otherwise interact with the Services. This may include your name, contact
        information, account credentials, payment information, photographs of a skin concern, and limited
        health-related details necessary to facilitate a clinical review.
      </p>
      <p>
        We also collect technical information automatically, including device and browser information, IP address,
        and usage data, using cookies and similar technologies.
      </p>

      <h2>2. How We Use Information</h2>
      <p>
        We use information to operate the Services, route your submission to an independent licensed healthcare
        professional for review, communicate results, process payments, secure the platform, comply with legal
        obligations, and improve product quality. We email you about your submission's status — for example, when we
        receive it, if a new photo is needed, when your result is ready, and occasional reminders if you haven't
        signed in to view a ready result. These emails never include your results, photos, or health details; you
        view your result by signing in to your account. Optional follow-up reminders after you view a result can be
        turned off in your account; to stop all messages or close your account, contact support@skintriage.org.
      </p>

      <h2>3. How We Share Information</h2>
      <p>
        Photographs and submission details are transmitted to the independent licensed healthcare professional
        assigned to review your submission. We share limited operational data with service providers that help us run
        the platform (for example, hosting, secure storage, email delivery, and payment processing) under appropriate
        contractual protections. We do not sell your personal information.
      </p>

      <h2>4. Security &amp; Encryption</h2>
      <p>
        Submission images and identifying information are encrypted in transit and at rest. Protected health
        information is held in a HIPAA-aligned vault and accessed only by the assigned reviewing professional and
        authorized personnel acting on their behalf. We use access controls, audit logging, and least-privilege
        practices to limit exposure.
      </p>

      <h2>5. Data Retention</h2>
      <p>
        We retain submission records for as long as needed to provide the Services, meet recordkeeping obligations,
        and resolve disputes. You may request deletion of your account and associated non-clinical data at any time,
        subject to applicable legal or regulatory retention requirements that apply to clinical records held by the
        reviewing professional.
      </p>

      <h2>6. Your Choices &amp; Rights</h2>
      <p>
        Depending on where you live, you may have rights to access, correct, delete, or restrict certain uses of your
        personal information. You can also opt out of non-essential communications. To exercise these rights, contact
        us using the information below.
      </p>

      <h2>7. Children's Privacy</h2>
      <p>
        The Services are intended for individuals 18 years of age or older. We do not knowingly collect personal
        information from children under 18.
      </p>

      <h2>8. Changes to This Policy</h2>
      <p>
        We may update this Privacy Policy from time to time. Material changes will be noted by updating the
        "Last Updated" date above and, where appropriate, providing additional notice through the Services.
      </p>

      <h2>9. Contact Us</h2>
      <p>
        Questions about this Privacy Policy or your information can be sent to{' '}
        <a href="mailto:support@skintriage.org">support@skintriage.org</a>.
      </p>
    </LegalLayout>
  );
};
