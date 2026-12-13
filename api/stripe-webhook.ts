import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleStripeWebhook } from '../lib/paymentHandlers';

export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  return handleStripeWebhook(req, res);
}
