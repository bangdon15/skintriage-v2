import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import type { ApiRequest, ApiResponse } from './lib/httpTypes';
import {
  handleAdminMode,
  handleConfirmPayment,
  handleCreatePaymentIntent,
  handleStripeWebhook
} from './lib/paymentHandlers';
import { getPublicStatus } from './lib/stripeConfig';
import { getSupabaseEnv } from './lib/supabaseServer';
import { getTrueVaultEnv } from './lib/truevault';
import { getEmailEnv } from './lib/emailService';
import {
  handleContactMessage,
  handleMarkPasswordChanged,
  handleSubmissionAction,
  handleSubmitScreening,
  handleTrackSubmission,
  handleUpdateProfilePii,
  handleUserPortalData,
  handleWaitlistSignup
} from './lib/submitHandlers';
import {
  handleProviderAssess,
  handleProviderBlob,
  handleProviderCaseDetail,
  handleProviderContactStatus,
  handleProviderQueue
} from './lib/providerHandlers';
import {
  handleProviderCompany,
  handleProviderProfile
} from './lib/providerProfileHandlers';
import {
  handleAdminAction,
  handleAdminData
} from './lib/adminHandlers';
import { handleCheckZip } from './lib/zipCheckHandler';

const app = express();
const PORT = Number(process.env.PORT || 3001);

// Guard against transient upstream TLS/keep-alive socket drops (Supabase/TrueVault/Stripe)
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection (recovered):', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[server] Uncaught exception (recovered):', err);
});

function safeRoute(
  handler: (req: ApiRequest, res: ApiResponse) => Promise<unknown>
): express.RequestHandler {
  return (req, res) => {
    Promise.resolve(handler(req as unknown as ApiRequest, res as unknown as ApiResponse)).catch((err) => {
      console.error(`[server] Route error on ${req.method} ${req.originalUrl}:`, err);
      if (!res.headersSent) {
        res.status(502).json({
          ok: false,
          error: 'Temporary connection reset to upstream service. Please try again.'
        });
      }
    });
  };
}

// 1. Mount Stripe webhook BEFORE express.json so signature verification receives the exact raw Buffer
app.post(
  '/api/stripe-webhook',
  express.raw({ type: 'application/json' }),
  safeRoute(handleStripeWebhook)
);

// 2. JSON body parser (25mb limit for base64 screening photo uploads)
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// 3. API endpoints
app.get('/api/admin/mode', safeRoute(handleAdminMode));
app.post('/api/admin/mode', safeRoute(handleAdminMode));
app.get('/api/admin/data', safeRoute(handleAdminData));
app.post('/api/admin/action', safeRoute(handleAdminAction));
app.post('/api/create-payment-intent', safeRoute(handleCreatePaymentIntent));
app.post('/api/confirm-payment', safeRoute(handleConfirmPayment));
app.post('/api/submit', safeRoute(handleSubmitScreening));
app.get('/api/track/:id', safeRoute(handleTrackSubmission));
app.get('/api/check-zip', safeRoute(handleCheckZip));
app.post('/api/check-zip', safeRoute(handleCheckZip));
app.post('/api/waitlist', safeRoute(handleWaitlistSignup));
app.post('/api/contact', safeRoute(handleContactMessage));
app.get('/api/me/portal', safeRoute(handleUserPortalData));
app.post('/api/me/profile-pii', safeRoute(handleUpdateProfilePii));
app.post('/api/me/password-changed', safeRoute(handleMarkPasswordChanged));
app.post('/api/me/submission-action', safeRoute(handleSubmissionAction));
app.get('/api/provider/queue', safeRoute(handleProviderQueue));
app.get('/api/provider/case/:trackingId', safeRoute(handleProviderCaseDetail));
app.get('/api/provider/blob/:blobId', safeRoute(handleProviderBlob));
app.post('/api/provider/assess', safeRoute(handleProviderAssess));
app.post('/api/provider/contact-status', safeRoute(handleProviderContactStatus));
app.get('/api/provider/profile', safeRoute(handleProviderProfile));
app.post('/api/provider/profile', safeRoute(handleProviderProfile));
app.get('/api/provider/company', safeRoute(handleProviderCompany));
app.post('/api/provider/company', safeRoute(handleProviderCompany));

app.use('/api/*', (_req, res) => {
  res.status(404).json({ ok: false, error: 'API route not found' });
});

// 4. Built Vite SPA static files + fallback routing
const distDir = path.join(__dirname, 'dist');
const distIndex = path.join(distDir, 'index.html');
const publicDir = path.join(__dirname, 'public');

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
}
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}

app.get('*', (_req, res) => {
  if (fs.existsSync(distIndex)) {
    return res.sendFile(distIndex);
  }
  return res
    .status(503)
    .send('Frontend build not found in dist/. Run "npm run build" first or use "npm run dev".');
});

app.listen(PORT, () => {
  const status = getPublicStatus();
  const sb = getSupabaseEnv();
  const tv = getTrueVaultEnv();
  const mail = getEmailEnv();

  console.log(`Skin Triage TypeScript server running at http://localhost:${PORT}`);
  console.log(
    `[Stripe] Demo Mode: ${status.demoMode ? 'ON (Test keys)' : 'OFF (Live keys)'} | Test keys: ${
      status.stripeConfigured.test ? 'loaded' : 'missing'
    } | Live keys: ${status.stripeConfigured.live ? 'loaded' : 'missing'}`
  );
  console.log(
    `[Supabase] Client: ${sb.configured ? 'configured' : 'pending'} | Admin Service Role: ${
      sb.adminConfigured ? 'configured' : 'pending'
    }`
  );
  console.log(`[TrueVault] Status: ${tv.configured ? 'configured' : 'pending'}`);
  console.log(`[Email] Resend: ${mail.configured ? 'configured' : 'preview mode (RESEND_API_KEY pending)'}`);
});
