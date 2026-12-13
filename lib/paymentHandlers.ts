import Stripe from 'stripe';
import type { ApiRequest, ApiResponse } from './httpTypes';
import {
  CREDITS_PER_PACKAGE,
  CURRENCY,
  PACKAGE_ID,
  PRICE_CENTS,
  createConfirmationProof,
  getDemoMode,
  getKeyPair,
  getPublicStatus,
  getStripeClient,
  setDemoMode,
  syncDemoModeFromDb,
  verifyConfirmationProof
} from './stripeConfig';
import { getPersistedCredits, recordFulfillment } from './creditsStore';
import { getSupabaseAdmin, verifyBearerUser } from './supabaseServer';

async function readRawRequestBody(req: ApiRequest): Promise<Buffer> {
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return Buffer.from(req.body, 'utf8');
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  try {
    const raw = await readRawRequestBody(req);
    if (!raw.length) return {};
    const parsed = JSON.parse(raw.toString('utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function handleAdminMode(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method === 'GET') {
    await syncDemoModeFromDb();
    return res.status(200).json(getPublicStatus());
  }

  if (req.method === 'POST') {
    const body = await readJsonBody(req);
    if (typeof body.demoMode === 'boolean') {
      setDemoMode(body.demoMode);
      const supabase = getSupabaseAdmin();
      if (supabase) {
        try {
          await supabase.from('admin_settings').upsert(
            {
              key: 'demo_mode',
              value: body.demoMode ? 'true' : 'false',
              updated_at: new Date().toISOString()
            },
            { onConflict: 'key' }
          );
        } catch {
          // Ignore if schema has not been applied yet
        }
      }
    }
    return res.status(200).json(getPublicStatus());
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}

const SKINTRIAGE_PMC_NAME = 'Skin Triage Checkout';
const cachedPmcIds = new Map<'test' | 'live', string>();

const PMC_PREFERENCES = {
  name: SKINTRIAGE_PMC_NAME,
  card: { display_preference: { preference: 'on' as const } },
  link: { display_preference: { preference: 'off' as const } },
  cashapp: { display_preference: { preference: 'on' as const } },
  amazon_pay: { display_preference: { preference: 'on' as const } },
  klarna: { display_preference: { preference: 'off' as const } },
  pay_by_bank: { display_preference: { preference: 'off' as const } },
  us_bank_account: { display_preference: { preference: 'off' as const } },
  affirm: { display_preference: { preference: 'off' as const } },
  afterpay_clearpay: { display_preference: { preference: 'off' as const } },
  bancontact: { display_preference: { preference: 'off' as const } },
  blik: { display_preference: { preference: 'off' as const } },
  crypto: { display_preference: { preference: 'off' as const } },
  eps: { display_preference: { preference: 'off' as const } },
  ideal: { display_preference: { preference: 'off' as const } },
  kakao_pay: { display_preference: { preference: 'off' as const } },
  mb_way: { display_preference: { preference: 'off' as const } },
  naver_pay: { display_preference: { preference: 'off' as const } },
  payco: { display_preference: { preference: 'off' as const } },
  pix: { display_preference: { preference: 'off' as const } },
  promptpay: { display_preference: { preference: 'off' as const } },
  samsung_pay: { display_preference: { preference: 'off' as const } },
  satispay: { display_preference: { preference: 'off' as const } },
  zip: { display_preference: { preference: 'off' as const } }
};

async function ensureSkinTriagePmcId(
  stripe: Stripe,
  mode: 'test' | 'live'
): Promise<string | undefined> {
  const cached = cachedPmcIds.get(mode);
  if (cached) return cached;

  try {
    const existingList = await stripe.paymentMethodConfigurations.list({ limit: 20 });
    const existing = existingList.data.find(
      (pmc) => pmc.name === SKINTRIAGE_PMC_NAME && pmc.active
    );
    if (existing) {
      const updated = await stripe.paymentMethodConfigurations.update(existing.id, PMC_PREFERENCES);
      cachedPmcIds.set(mode, updated.id);
      return updated.id;
    }

    const created = await stripe.paymentMethodConfigurations.create(PMC_PREFERENCES);
    cachedPmcIds.set(mode, created.id);
    return created.id;
  } catch (err) {
    console.warn(
      '[paymentHandlers] PaymentMethodConfiguration setup fell back to Stripe default:',
      err instanceof Error ? err.message : err
    );
    return undefined;
  }
}

export async function handleCreatePaymentIntent(
  req: ApiRequest,
  res: ApiResponse
): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = await readJsonBody(req);
  const email = typeof body.email === 'string' ? body.email.trim() : '';

  const demoMode = await syncDemoModeFromDb();
  const client = getStripeClient(demoMode);

  if (!client) {
    return res.status(200).json({
      ok: false,
      configured: false,
      demoMode,
      activeMode: demoMode ? 'test' : 'live',
      livemode: !demoMode,
      error: `Stripe ${demoMode ? 'Test' : 'Live'} keys are not configured yet.`
    });
  }

  try {
    const existingCredits = email
      ? await getPersistedCredits(null, email, client.keys.livemode).catch(() => 0)
      : 0;
    const pmcId = await ensureSkinTriagePmcId(client.stripe, client.keys.activeMode);

    const intent = await client.stripe.paymentIntents.create({
      amount: PRICE_CENTS,
      currency: CURRENCY,
      ...(pmcId
        ? { payment_method_configuration: pmcId }
        : { automatic_payment_methods: { enabled: true } }),
      description: 'Skin Triage — 5 screening submissions',
      metadata: {
        package: PACKAGE_ID,
        credits_to_add: String(CREDITS_PER_PACKAGE),
        email,
        mode: client.keys.activeMode
      }
    });

    return res.status(200).json({
      ok: true,
      configured: true,
      demoMode,
      activeMode: client.keys.activeMode,
      livemode: client.keys.livemode,
      publishableKey: client.keys.publishableKey,
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      confirmationProof: createConfirmationProof(intent.id, client.keys.livemode),
      amount: PRICE_CENTS,
      currency: CURRENCY,
      credits: CREDITS_PER_PACKAGE,
      existingCredits
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to create Stripe PaymentIntent';
    return res.status(400).json({
      ok: false,
      configured: true,
      demoMode,
      activeMode: client.keys.activeMode,
      error: message
    });
  }
}

export async function handleConfirmPayment(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = await readJsonBody(req);
  const paymentIntentId = typeof body.paymentIntentId === 'string' ? body.paymentIntentId.trim() : '';
  const confirmationProof =
    typeof body.confirmationProof === 'string' ? body.confirmationProof.trim() : undefined;
  const clientSecret =
    typeof body.clientSecret === 'string' ? body.clientSecret.trim() : undefined;
  const bodyEmail = typeof body.email === 'string' ? body.email.trim() : '';

  if (!paymentIntentId || !paymentIntentId.startsWith('pi_')) {
    return res.status(400).json({ ok: false, paid: false, error: 'Invalid PaymentIntent ID' });
  }

  const demoMode = await syncDemoModeFromDb();
  const candidates = [getStripeClient(demoMode), getStripeClient(!demoMode)].filter(
    (entry): entry is NonNullable<ReturnType<typeof getStripeClient>> => entry !== null
  );

  if (!candidates.length) {
    return res.status(503).json({ ok: false, paid: false, error: 'Stripe is not configured' });
  }

  let matchedIntent: Stripe.PaymentIntent | null = null;
  let matchedLivemode = false;

  for (const candidate of candidates) {
    try {
      const pi = await candidate.stripe.paymentIntents.retrieve(paymentIntentId);
      matchedIntent = pi;
      matchedLivemode = pi.livemode;
      break;
    } catch {
      // Try opposite key pair (e.g. if mode toggled while 3DS redirect was in flight)
    }
  }

  if (!matchedIntent) {
    return res.status(404).json({ ok: false, paid: false, error: 'PaymentIntent not found' });
  }

  const proofOk = verifyConfirmationProof(matchedIntent.id, matchedLivemode, confirmationProof);
  const secretOk = Boolean(clientSecret && matchedIntent.client_secret === clientSecret);
  if (!proofOk && !secretOk) {
    return res.status(403).json({
      ok: false,
      paid: false,
      error: 'Unable to verify PaymentIntent ownership'
    });
  }

  if (matchedIntent.status !== 'succeeded') {
    return res.status(200).json({
      ok: false,
      paid: false,
      status: matchedIntent.status,
      error: `Payment status is "${matchedIntent.status}"`
    });
  }

  const authHeader = Array.isArray(req.headers.authorization)
    ? req.headers.authorization[0]
    : req.headers.authorization;
  const authedUser = await verifyBearerUser(authHeader);

  const email =
    bodyEmail ||
    authedUser?.email ||
    matchedIntent.metadata?.email ||
    matchedIntent.receipt_email ||
    'guest@skintriage.org';
  const creditsRaw = Number.parseInt(matchedIntent.metadata?.credits_to_add || '', 10);
  const credits = Number.isFinite(creditsRaw) && creditsRaw > 0 ? creditsRaw : CREDITS_PER_PACKAGE;

  const fulfillment = await recordFulfillment({
    paymentIntentId: matchedIntent.id,
    userId: authedUser?.userId || null,
    email,
    credits,
    livemode: matchedIntent.livemode,
    source: 'confirm'
  });

  return res.status(200).json({
    ok: true,
    paid: true,
    paymentIntentId: matchedIntent.id,
    livemode: matchedIntent.livemode,
    creditsAdded: credits,
    total_credits: fulfillment.totalCredits
  });
}

export async function handleStripeWebhook(req: ApiRequest, res: ApiResponse): Promise<unknown> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ received: false, error: 'Method not allowed' });
  }

  const sigHeader = req.headers['stripe-signature'];
  const signature = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;
  if (!signature) {
    return res.status(400).json({ received: false, error: 'Missing stripe-signature header' });
  }

  const rawBody = await readRawRequestBody(req);
  const keyPairs = [getKeyPair(true), getKeyPair(false)].filter(
    (pair) => Boolean(pair.secretKey && pair.webhookSecret)
  );

  if (!keyPairs.length) {
    return res.status(400).json({ received: false, error: 'Webhook secret not configured' });
  }

  let verifiedEvent: Stripe.Event | null = null;
  for (const pair of keyPairs) {
    try {
      const stripe = new Stripe(pair.secretKey);
      verifiedEvent = stripe.webhooks.constructEvent(rawBody, signature, pair.webhookSecret);
      break;
    } catch {
      // Try next secret pair (test vs live)
    }
  }

  if (!verifiedEvent) {
    return res.status(400).json({ received: false, error: 'Invalid Stripe webhook signature' });
  }

  if (verifiedEvent.type === 'payment_intent.succeeded') {
    const pi = verifiedEvent.data.object as Stripe.PaymentIntent;
    const email = pi.metadata?.email || pi.receipt_email || 'guest@skintriage.org';
    const creditsRaw = Number.parseInt(pi.metadata?.credits_to_add || '', 10);
    const credits =
      Number.isFinite(creditsRaw) && creditsRaw > 0 ? creditsRaw : CREDITS_PER_PACKAGE;

    await recordFulfillment({
      paymentIntentId: pi.id,
      email,
      credits,
      livemode: pi.livemode,
      source: 'webhook'
    });
  }

  return res.status(200).json({
    received: true,
    type: verifiedEvent.type,
    livemode: verifiedEvent.livemode
  });
}
