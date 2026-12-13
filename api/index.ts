import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { ApiRequest, ApiResponse } from '../lib/httpTypes';
import {
  handleAdminMode,
  handleConfirmPayment,
  handleCreatePaymentIntent
} from '../lib/paymentHandlers';
import {
  handleContactMessage,
  handleMarkPasswordChanged,
  handleSubmissionAction,
  handleSubmitScreening,
  handleTrackSubmission,
  handleUpdateProfilePii,
  handleUserPortalData,
  handleWaitlistSignup
} from '../lib/submitHandlers';
import {
  handleProviderAssess,
  handleProviderBlob,
  handleProviderCaseDetail,
  handleProviderContactStatus,
  handleProviderQueue
} from '../lib/providerHandlers';
import {
  handleProviderCompany,
  handleProviderProfile
} from '../lib/providerProfileHandlers';
import {
  handleAdminAction,
  handleAdminData
} from '../lib/adminHandlers';
import { handleCheckZip } from '../lib/zipCheckHandler';

function resolveApiSubpath(req: VercelRequest): string {
  const rawParam = req.query?.__path;
  if (typeof rawParam === 'string' && rawParam.trim()) {
    return '/' + rawParam.replace(/^\/+|\/+$/g, '');
  }
  if (Array.isArray(rawParam) && rawParam.length > 0) {
    return '/' + rawParam.map((s) => String(s).replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/');
  }
  try {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    const stripped = pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
    return '/' + stripped;
  } catch {
    return '/';
  }
}

/**
 * Unified Skin Triage v2 Serverless API Router.
 * Consolidates all JSON/media API endpoints into a single warm serverless function
 * (plus standalone raw-body `api/stripe-webhook.ts`), staying comfortably within
 * Vercel Hobby's 12-function limit while sharing in-memory auth/ZIP/blob caches.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const subpath = resolveApiSubpath(req);
  const apiReq = req as unknown as ApiRequest;
  const apiRes = res as unknown as ApiResponse;
  apiReq.params = apiReq.params || {};

  try {
    switch (subpath) {
      case '/admin/mode':
        return await handleAdminMode(apiReq, apiRes);
      case '/admin/data':
        return await handleAdminData(apiReq, apiRes);
      case '/admin/action':
        return await handleAdminAction(apiReq, apiRes);
      case '/create-payment-intent':
        return await handleCreatePaymentIntent(apiReq, apiRes);
      case '/confirm-payment':
        return await handleConfirmPayment(apiReq, apiRes);
      case '/submit':
        return await handleSubmitScreening(apiReq, apiRes);
      case '/check-zip':
        return await handleCheckZip(apiReq, apiRes);
      case '/waitlist':
        return await handleWaitlistSignup(apiReq, apiRes);
      case '/contact':
        return await handleContactMessage(apiReq, apiRes);
      case '/me/portal':
        return await handleUserPortalData(apiReq, apiRes);
      case '/me/profile-pii':
        return await handleUpdateProfilePii(apiReq, apiRes);
      case '/me/password-changed':
        return await handleMarkPasswordChanged(apiReq, apiRes);
      case '/me/submission-action':
        return await handleSubmissionAction(apiReq, apiRes);
      case '/provider/queue':
        return await handleProviderQueue(apiReq, apiRes);
      case '/provider/assess':
        return await handleProviderAssess(apiReq, apiRes);
      case '/provider/contact-status':
        return await handleProviderContactStatus(apiReq, apiRes);
      case '/provider/profile':
        return await handleProviderProfile(apiReq, apiRes);
      case '/provider/company':
        return await handleProviderCompany(apiReq, apiRes);
      default:
        break;
    }

    const trackMatch = subpath.match(/^\/track\/([^/]+)$/);
    if (trackMatch) {
      apiReq.params.id = decodeURIComponent(trackMatch[1]);
      return await handleTrackSubmission(apiReq, apiRes);
    }

    const caseMatch = subpath.match(/^\/provider\/case\/([^/]+)$/);
    if (caseMatch) {
      apiReq.params.trackingId = decodeURIComponent(caseMatch[1]);
      return await handleProviderCaseDetail(apiReq, apiRes);
    }

    const blobMatch = subpath.match(/^\/provider\/blob\/([^/]+)$/);
    if (blobMatch) {
      apiReq.params.blobId = decodeURIComponent(blobMatch[1]);
      return await handleProviderBlob(apiReq, apiRes);
    }

    return res.status(404).json({ ok: false, error: `API route not found: ${subpath}` });
  } catch (err) {
    console.error(`[api/index] Route error on ${req.method} /api${subpath}:`, err);
    if (!res.headersSent) {
      return res.status(502).json({
        ok: false,
        error: 'Temporary connection reset to upstream service. Please try again.'
      });
    }
    return undefined;
  }
}
