const {
  PRICE_CENTS,
  CURRENCY,
  CREDITS_PER_PACKAGE,
  PACKAGE_ID,
  getDemoMode,
  setDemoMode,
  getKeyPair,
  getStripeClient,
  getPublicStatus,
  createConfirmationProof,
  verifyConfirmationProof
} = require('./stripeConfig');
const { recordFulfillment } = require('./creditsStore');

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return req.body;
}

function handleAdminMode(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json(getPublicStatus());
  }
  if (req.method === 'POST') {
    const body = parseBody(req);
    if (typeof body.demoMode === 'boolean') {
      setDemoMode(body.demoMode);
    }
    return res.status(200).json(getPublicStatus());
  }
  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'Method not allowed' });
}

async function handleCreatePaymentIntent(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = parseBody(req);
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
  const { cfg, stripe } = getStripeClient();

  if (!stripe) {
    return res.status(200).json({
      ok: false,
      configured: false,
      demoMode: !cfg.livemode,
      mode: cfg.mode,
      livemode: cfg.livemode,
      amount: PRICE_CENTS,
      currency: CURRENCY,
      credits: CREDITS_PER_PACKAGE,
      error: cfg.livemode
        ? 'Stripe Live keys are not configured yet (set STRIPE_LIVE_PUBLISHABLE_KEY and STRIPE_LIVE_SECRET_KEY).'
        : 'Stripe Test keys are not configured yet (set STRIPE_TEST_PUBLISHABLE_KEY and STRIPE_TEST_SECRET_KEY in .env).'
    });
  }

  try {
    const pi = await stripe.paymentIntents.create({
      amount: PRICE_CENTS,
      currency: CURRENCY,
      automatic_payment_methods: { enabled: true },
      description: 'Skin Triage — 5 screening submissions',
      receipt_email: email || undefined,
      metadata: {
        package: PACKAGE_ID,
        credits_to_add: String(CREDITS_PER_PACKAGE),
        email,
        request_id: requestId,
        environment_mode: cfg.mode
      }
    });

    const confirmationProof = createConfirmationProof(pi.id, email, cfg.livemode);

    return res.status(200).json({
      ok: true,
      configured: true,
      demoMode: !cfg.livemode,
      mode: cfg.mode,
      livemode: cfg.livemode,
      clientSecret: pi.client_secret,
      publishableKey: cfg.publishableKey,
      paymentIntentId: pi.id,
      confirmationProof,
      amount: PRICE_CENTS,
      currency: CURRENCY,
      credits: CREDITS_PER_PACKAGE
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      configured: true,
      error: err && err.message ? err.message : 'Unable to start payment.'
    });
  }
}

async function handleConfirmPayment(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = parseBody(req);
  const paymentIntentId = typeof body.paymentIntentId === 'string' ? body.paymentIntentId.trim() : '';
  const confirmationProof = typeof body.confirmationProof === 'string' ? body.confirmationProof.trim() : '';
  const clientSecret = typeof body.clientSecret === 'string' ? body.clientSecret.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';

  if (!paymentIntentId) {
    return res.status(400).json({ ok: false, error: 'Missing paymentIntentId.' });
  }

  const { cfg, stripe } = getStripeClient();
  if (!stripe) {
    return res.status(400).json({ ok: false, error: 'Stripe is not configured for the active mode.' });
  }

  try {
    const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
    if (pi.livemode !== cfg.livemode) {
      return res.status(400).json({ ok: false, error: 'Payment mode mismatch.' });
    }

    const piEmail = email || (pi.metadata && pi.metadata.email) || pi.receipt_email || '';
    const proofOk = confirmationProof
      ? verifyConfirmationProof(confirmationProof, pi.id, piEmail, cfg.livemode)
      : (clientSecret && pi.client_secret === clientSecret);

    if (!proofOk) {
      return res.status(403).json({ ok: false, error: 'Invalid payment verification token.' });
    }

    if (pi.status !== 'succeeded' || pi.amount_received < PRICE_CENTS) {
      return res.status(200).json({
        ok: false,
        paid: false,
        status: pi.status,
        error: 'Payment has not completed yet.'
      });
    }

    const fulfilled = recordFulfillment({
      paymentIntentId: pi.id,
      email: piEmail,
      credits: Number((pi.metadata && pi.metadata.credits_to_add) || CREDITS_PER_PACKAGE),
      livemode: pi.livemode,
      source: 'confirm'
    });

    return res.status(200).json({
      ok: true,
      paid: true,
      paymentIntentId: pi.id,
      livemode: pi.livemode,
      creditsAdded: CREDITS_PER_PACKAGE,
      total_credits: fulfilled.totalCredits
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err && err.message ? err.message : 'Unable to confirm payment.'
    });
  }
}

function readRawRequestBody(req) {
  if (Buffer.isBuffer(req.body)) return Promise.resolve(req.body);
  if (typeof req.body === 'string') return Promise.resolve(Buffer.from(req.body, 'utf8'));
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function handleStripeWebhook(req, res, providedRawBody) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sig = req.headers['stripe-signature'];
  if (!sig) {
    return res.status(400).send('Missing stripe-signature header');
  }

  const rawBody = providedRawBody || (await readRawRequestBody(req));
  const candidates = [getKeyPair(true), getKeyPair(false)].filter(c => c.secretKey && c.webhookSecret);
  if (!candidates.length) {
    return res.status(500).send('Webhook signing secret not configured');
  }

  const Stripe = require('stripe');
  let event = null;
  for (const cfg of candidates) {
    try {
      const client = new Stripe(cfg.secretKey);
      const parsed = client.webhooks.constructEvent(rawBody, sig, cfg.webhookSecret);
      if (parsed.livemode === cfg.livemode) {
        event = parsed;
        break;
      }
    } catch (_) {
      /* Try next mode secret */
    }
  }

  if (!event) {
    return res.status(400).send('Webhook signature verification failed');
  }

  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object;
    recordFulfillment({
      paymentIntentId: pi.id,
      email: (pi.metadata && pi.metadata.email) || pi.receipt_email || '',
      credits: Number((pi.metadata && pi.metadata.credits_to_add) || CREDITS_PER_PACKAGE),
      livemode: event.livemode,
      source: 'webhook'
    });
  }

  return res.status(200).json({
    received: true,
    type: event.type,
    livemode: event.livemode
  });
}

module.exports = {
  handleAdminMode,
  handleCreatePaymentIntent,
  handleConfirmPayment,
  handleStripeWebhook
};
