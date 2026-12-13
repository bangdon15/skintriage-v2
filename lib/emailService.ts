import { getDemoMode } from './stripeConfig';

export interface EmailSendResult {
  sent: boolean;
  provider: 'resend' | 'preview';
  messageId?: string;
  to: string;
  subject: string;
  ctaUrl: string;
  error?: string;
}

export interface DevPreviewEmail {
  id: string;
  to: string;
  from: string;
  subject: string;
  ctaUrl: string;
  template: 'submission_received' | 'result_ready' | 'retake_requested';
  createdAt: string;
}

const recentPreviewEmails: DevPreviewEmail[] = [];

export function getRecentPreviewEmails(): DevPreviewEmail[] {
  return [...recentPreviewEmails];
}

export function getEmailEnv() {
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || 'Skin Triage <notifications@skintriage.org>').trim();
  const appBaseUrl = (process.env.APP_BASE_URL || 'http://localhost:3001').trim().replace(/\/+$/, '');
  return {
    resendApiKey,
    from,
    appBaseUrl,
    configured: Boolean(resendApiKey && resendApiKey.startsWith('re_'))
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Shared branded HTML wrapper matching live Skin Triage <notifications@skintriage.org> emails
 * verbatim: centered card, Skin Triage logo, dark navy header bar (#003858), zero PHI
 * ("Hello,"), navy CTA button, fallback /login URL, and all 6 legal/privacy disclaimers.
 */
function renderBrandedEmailHtml(opts: {
  bannerTitle: string;
  paragraphs: string[];
  buttonLabel: string;
  ctaUrl: string;
  loginUrl: string;
  logoUrl: string;
}): string {
  const safeBanner = escapeHtml(opts.bannerTitle);
  const safeButton = escapeHtml(opts.buttonLabel);
  const safeCta = escapeHtml(opts.ctaUrl);
  const safeLogin = escapeHtml(opts.loginUrl);
  const safeLogo = escapeHtml(opts.logoUrl);

  const bodyHtml = opts.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#1E293B;">${escapeHtml(p)}</p>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeBanner} — Skin Triage</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#F4F6F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:10px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 2px 10px rgba(2,43,66,0.06);">
    <tr>
      <td align="center" style="padding:26px 24px 18px 24px;background:#FFFFFF;">
        <img src="${safeLogo}" alt="Skin Triage — Spot early. Live fully." style="height:50px;width:auto;display:block;border:0;" />
      </td>
    </tr>
    <tr>
      <td align="center" style="background-color:#003858;padding:16px 24px;">
        <h1 style="margin:0;font-size:19px;font-weight:700;color:#FFFFFF;letter-spacing:0.01em;">${safeBanner}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 30px 22px 30px;">
        <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#1E293B;">Hello,</p>
        ${bodyHtml}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 16px 0;">
          <tr>
            <td align="center">
              <a href="${safeCta}" style="display:inline-block;background-color:#003858;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:12px 26px;border-radius:6px;">${safeButton}</a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 22px 0;font-size:12.5px;line-height:1.55;color:#64748B;text-align:center;">
          Or go to <a href="${safeLogin}" style="color:#006890;text-decoration:underline;">${safeLogin}</a> and sign in with the email address you used when you submitted.
        </p>

        <hr style="border:none;border-top:1px solid #E2E8F0;margin:20px 0;" />

        <div style="font-size:11.5px;line-height:1.55;color:#64748B;">
          <p style="margin:0 0 10px 0;"><strong style="color:#475569;">Screening limitations:</strong> A Skin Triage result is a clinical impression, not a definitive medical conclusion or treatment plan. Please follow up with your own healthcare provider about any skin concern.</p>
          <p style="margin:0 0 10px 0;"><strong style="color:#475569;">Emergencies:</strong> If you think you are having a medical emergency, call 911 or go to the nearest emergency room. Do not wait for an email or a review from Skin Triage.</p>
          <p style="margin:0 0 10px 0;"><strong style="color:#475569;">Please do not reply:</strong> This mailbox isn't monitored, and email isn't a secure way to share health information. Please don't send photos or medical details by email. For questions, contact <a href="mailto:support@skintriage.org" style="color:#006890;">support@skintriage.org</a>.</p>
          <p style="margin:0 0 10px 0;"><strong style="color:#475569;">Security:</strong> Skin Triage will never ask for your password or verification code by email. If you didn't request a review, don't click the link — let us know at <a href="mailto:support@skintriage.org" style="color:#006890;">support@skintriage.org</a>.</p>
          <p style="margin:0 0 10px 0;"><strong style="color:#475569;">Why you received this:</strong> You requested a Skin Triage review and agreed to receive status emails about it. These service messages are part of the review and can't be turned off while it's active. Optional reminders after you view your result can be turned off in your account. To close your account or stop all messages, contact <a href="mailto:support@skintriage.org" style="color:#006890;">support@skintriage.org</a>.</p>
          <p style="margin:0;"><strong style="color:#475569;">Confidentiality notice:</strong> This message is intended only for the person it is addressed to. If you received it by mistake, please delete it and notify <a href="mailto:support@skintriage.org" style="color:#006890;">support@skintriage.org</a>.</p>
        </div>
      </td>
    </tr>
    <tr>
      <td align="center" style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 24px;font-size:11px;color:#94A3B8;">
        &copy; 2026 Skin Triage, LLC &middot; This is an automated message.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function dispatchBrandedEmail(opts: {
  to: string;
  subject: string;
  bannerTitle: string;
  paragraphs: string[];
  buttonLabel: string;
  ctaUrl: string;
  loginUrl: string;
  template: DevPreviewEmail['template'];
  baseUrl?: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailEnv();
  const base = (opts.baseUrl || cfg.appBaseUrl).replace(/\/+$/, '');
  const isLocalHost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(base);
  const logoUrl =
    (process.env.EMAIL_LOGO_URL || '').trim() ||
    (isLocalHost ? 'https://skintriage-v2.vercel.app/assets/logo.png' : `${base}/assets/logo.png`);
  const html = renderBrandedEmailHtml({
    bannerTitle: opts.bannerTitle,
    paragraphs: opts.paragraphs,
    buttonLabel: opts.buttonLabel,
    ctaUrl: opts.ctaUrl,
    loginUrl: opts.loginUrl,
    logoUrl
  });

  const text = [
    'Hello,',
    '',
    ...opts.paragraphs,
    '',
    `${opts.buttonLabel}: ${opts.ctaUrl}`,
    `Or go to ${opts.loginUrl} and sign in with the email address you used when you submitted.`,
    '',
    'Screening limitations: A Skin Triage result is a clinical impression, not a definitive medical conclusion or treatment plan. Please follow up with your own healthcare provider about any skin concern.',
    'Emergencies: If you think you are having a medical emergency, call 911 or go to the nearest emergency room. Do not wait for an email or a review from Skin Triage.',
    "Please do not reply: This mailbox isn't monitored, and email isn't a secure way to share health information. For questions, contact support@skintriage.org.",
    '© 2026 Skin Triage, LLC · This is an automated message.'
  ].join('\n');

  const previewRecord: DevPreviewEmail = {
    id: `preview_${Date.now()}`,
    to: opts.to,
    from: cfg.from,
    subject: opts.subject,
    ctaUrl: opts.ctaUrl,
    template: opts.template,
    createdAt: new Date().toISOString()
  };
  recentPreviewEmails.unshift(previewRecord);
  if (recentPreviewEmails.length > 20) recentPreviewEmails.length = 20;

  if (!cfg.configured) {
    console.log(
      `[emailService] Preview (RESEND_API_KEY pending) -> To: ${opts.to} | Subject: "${opts.subject}" | CTA: ${opts.ctaUrl}`
    );
    return {
      sent: false,
      provider: 'preview',
      messageId: previewRecord.id,
      to: opts.to,
      subject: opts.subject,
      ctaUrl: opts.ctaUrl
    };
  }

  try {
    const sendOnce = async (fromAddress: string) => {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [opts.to],
          subject: opts.subject,
          html,
          text
        })
      });
      const data = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
      return { ok: resp.ok, status: resp.status, data };
    };

    let attempt = await sendOnce(cfg.from);
    if (
      !attempt.ok &&
      getDemoMode() &&
      cfg.from.indexOf('onboarding@resend.dev') === -1 &&
      /not verified|domain/i.test(String(attempt.data?.message || ''))
    ) {
      attempt = await sendOnce('Skin Triage <onboarding@resend.dev>');
    }

    if (!attempt.ok) {
      console.warn('[emailService] Resend send failed:', attempt.data.message || attempt.status);
      return {
        sent: false,
        provider: 'resend',
        to: opts.to,
        subject: opts.subject,
        ctaUrl: opts.ctaUrl,
        error: attempt.data.message || `HTTP ${attempt.status}`
      };
    }
    return {
      sent: true,
      provider: 'resend',
      messageId: attempt.data.id,
      to: opts.to,
      subject: opts.subject,
      ctaUrl: opts.ctaUrl
    };
  } catch (err) {
    return {
      sent: false,
      provider: 'resend',
      to: opts.to,
      subject: opts.subject,
      ctaUrl: opts.ctaUrl,
      error: err instanceof Error ? err.message : 'Email network error'
    };
  }
}

/**
 * Email 1 (Exact live Skin Triage copy): "We received your Skin Triage submission"
 * For first-time users, `ctaUrl` can hold the secure 1-click Supabase setup link so
 * clicking "Sign In to Your Account" lands straight on the forced password-setup screen.
 */
export async function sendSubmissionReceivedEmail(params: {
  to: string;
  ctaUrl?: string;
  baseUrl?: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailEnv();
  const base = (params.baseUrl || cfg.appBaseUrl).replace(/\/+$/, '');
  const loginUrl = `${base}/login`;
  return dispatchBrandedEmail({
    to: params.to,
    subject: 'We received your Skin Triage submission',
    bannerTitle: 'Submission Received',
    paragraphs: [
      "We received your submission, and a licensed healthcare professional will review it. Typically you will hear back within one to three business days. We'll email you when your result is ready. To protect your privacy, we never include results or health details in email."
    ],
    buttonLabel: 'Sign In to Your Account',
    ctaUrl: params.ctaUrl || loginUrl,
    loginUrl,
    template: 'submission_received',
    baseUrl: base
  });
}

/**
 * Email 2 (Exact live Skin Triage copy): "Your submission just received a result"
 * Triggered when a Reviewing Provider submits "Suspicious" or "Not Suspicious at This Time".
 */
export async function sendResultReadyEmail(params: {
  to: string;
  ctaUrl?: string;
  baseUrl?: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailEnv();
  const base = (params.baseUrl || cfg.appBaseUrl).replace(/\/+$/, '');
  const loginUrl = `${base}/login`;
  return dispatchBrandedEmail({
    to: params.to,
    subject: 'Your submission just received a result',
    bannerTitle: 'Your Result Is Ready',
    paragraphs: [
      'Your submission just received a result from a licensed healthcare professional. To protect your privacy, we never include results or health details in email.',
      'Please sign in to your Skin Triage account to view your result.'
    ],
    buttonLabel: 'Sign In to View Your Result',
    ctaUrl: params.ctaUrl || loginUrl,
    loginUrl,
    template: 'result_ready',
    baseUrl: base
  });
}

/**
 * Email 3 (Same brand template + zero PHI): "New photo needed for your Skin Triage submission"
 * Triggered when a Reviewing Provider clicks "Retake" (always free / 0 credits used).
 */
export async function sendRetakeRequestedEmail(params: {
  to: string;
  ctaUrl?: string;
  baseUrl?: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailEnv();
  const base = (params.baseUrl || cfg.appBaseUrl).replace(/\/+$/, '');
  const loginUrl = `${base}/login`;
  return dispatchBrandedEmail({
    to: params.to,
    subject: 'New photo needed for your Skin Triage submission',
    bannerTitle: 'New Photo Needed',
    paragraphs: [
      'A licensed healthcare professional reviewed your submission and requested a clearer photo before completing your assessment. To protect your privacy, we never include images or health details in email.',
      'Please sign in to your Skin Triage account to upload new photos at no additional cost (retakes never use one of your screening credits).'
    ],
    buttonLabel: 'Sign In to Submit Free Retake',
    ctaUrl: params.ctaUrl || loginUrl,
    loginUrl,
    template: 'retake_requested',
    baseUrl: base
  });
}

const CONTACT_TOPIC_DEST: Record<string, { email: string; label: string }> = {
  support: { email: 'support@skintriage.org', label: 'Patient Support' },
  provider: { email: 'providers@skintriage.org', label: 'Healthcare Providers' },
  partnership: { email: 'partners@skintriage.org', label: 'Partnerships & Employers' },
  other: { email: 'support@skintriage.org', label: 'General Inquiry' }
};

/**
 * General non-medical Contact Us inquiry router (/contact -> department inbox via Resend).
 */
export async function sendContactInquiryEmail(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ sent: boolean; provider: string; destination: string; error?: string }> {
  const cfg = getEmailEnv();
  const route = CONTACT_TOPIC_DEST[params.subject] || CONTACT_TOPIC_DEST.other;
  const overrideInbox = (process.env.CONTACT_INBOX_EMAIL || '').trim();
  const destination = overrideInbox || route.email;
  const subjectLine = `[Skin Triage Contact · ${route.label}] Message from ${params.name}`;

  const safeHtml = `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#1E293B;line-height:1.6;">
    <h2 style="color:#003858;margin-bottom:8px;">New Contact Inquiry — ${escapeHtml(route.label)}</h2>
    <p><strong>From:</strong> ${escapeHtml(params.name)} &lt;${escapeHtml(params.email)}&gt;</p>
    <p><strong>Topic:</strong> ${escapeHtml(route.label)}</p>
    <hr style="border:none;border-top:1px solid #E2E8F0;margin:16px 0;" />
    <p style="white-space:pre-wrap;">${escapeHtml(params.message)}</p>
  </body></html>`;

  const text = `New Contact Inquiry (${route.label})\nFrom: ${params.name} <${params.email}>\n\n${params.message}`;

  if (!cfg.configured) {
    console.log(
      `[emailService] Contact Inquiry Preview -> To: ${destination} | Reply-To: ${params.email} | Topic: ${route.label}`
    );
    return { sent: false, provider: 'preview', destination };
  }

  try {
    const sendOnce = async (fromAddress: string) => {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [destination],
          reply_to: params.email,
          subject: subjectLine,
          html: safeHtml,
          text
        })
      });
      const data = (await resp.json().catch(() => ({}))) as { message?: string };
      return { ok: resp.ok, status: resp.status, data };
    };

    let attempt = await sendOnce(cfg.from);
    if (
      !attempt.ok &&
      getDemoMode() &&
      cfg.from.indexOf('onboarding@resend.dev') === -1 &&
      /not verified|domain/i.test(String(attempt.data?.message || ''))
    ) {
      attempt = await sendOnce('Skin Triage <onboarding@resend.dev>');
    }

    if (!attempt.ok) {
      return {
        sent: false,
        provider: 'resend',
        destination,
        error: attempt.data.message || `HTTP ${attempt.status}`
      };
    }
    return { sent: true, provider: 'resend', destination };
  } catch (err) {
    return {
      sent: false,
      provider: 'resend',
      destination,
      error: err instanceof Error ? err.message : 'Network error'
    };
  }
}
