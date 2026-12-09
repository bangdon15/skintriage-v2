const crypto = require('crypto');

const PRICE_CENTS = 999;
const CURRENCY = 'usd';
const CREDITS_PER_PACKAGE = 5;
const PACKAGE_ID = '5_screenings';

let runtimeDemoMode = String(process.env.DEMO_MODE ?? 'true').toLowerCase() !== 'false';
const fallbackProofSecret = crypto.randomBytes(32).toString('hex');

function getDemoMode() {
  return runtimeDemoMode;
}

function setDemoMode(enabled) {
  runtimeDemoMode = Boolean(enabled);
  return runtimeDemoMode;
}

function getKeyPair(targetDemoMode) {
  const isDemo = Boolean(targetDemoMode);
  const genericPub = (process.env.STRIPE_PUBLISHABLE_KEY || '').trim();
  const genericSec = (process.env.STRIPE_SECRET_KEY || '').trim();
  const genericWh = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();

  if (isDemo) {
    const publishableKey = (
      process.env.STRIPE_TEST_PUBLISHABLE_KEY ||
      (genericPub.startsWith('pk_test_') ? genericPub : '')
    ).trim();
    const secretKey = (
      process.env.STRIPE_TEST_SECRET_KEY ||
      (/^(sk|rk)_test_/.test(genericSec) ? genericSec : '')
    ).trim();
    const webhookSecret = (process.env.STRIPE_TEST_WEBHOOK_SECRET || '').trim();

    return {
      mode: 'test',
      livemode: false,
      publishableKey,
      secretKey,
      webhookSecret,
      configured: Boolean(publishableKey.startsWith('pk_test_') && /^(sk|rk)_test_/.test(secretKey))
    };
  }

  const publishableKey = (
    process.env.STRIPE_LIVE_PUBLISHABLE_KEY ||
    (genericPub.startsWith('pk_live_') ? genericPub : '')
  ).trim();
  const secretKey = (
    process.env.STRIPE_LIVE_SECRET_KEY ||
    (/^(sk|rk)_live_/.test(genericSec) ? genericSec : '')
  ).trim();
  const webhookSecret = (process.env.STRIPE_LIVE_WEBHOOK_SECRET || genericWh).trim();

  return {
    mode: 'live',
    livemode: true,
    publishableKey,
    secretKey,
    webhookSecret,
    configured: Boolean(publishableKey.startsWith('pk_live_') && /^(sk|rk)_live_/.test(secretKey))
  };
}

function getStripeClient(targetDemoMode = getDemoMode()) {
  const cfg = getKeyPair(targetDemoMode);
  if (!cfg.configured) return { cfg, stripe: null };
  const Stripe = require('stripe');
  return { cfg, stripe: new Stripe(cfg.secretKey) };
}

function getPublicStatus() {
  const testCfg = getKeyPair(true);
  const liveCfg = getKeyPair(false);
  const demoMode = getDemoMode();
  const active = demoMode ? testCfg : liveCfg;
  return {
    demoMode,
    activeMode: active.mode,
    livemode: active.livemode,
    configured: active.configured,
    stripeConfigured: {
      test: testCfg.configured,
      live: liveCfg.configured,
      testWebhook: Boolean(testCfg.webhookSecret),
      liveWebhook: Boolean(liveCfg.webhookSecret)
    }
  };
}

function getProofSecret() {
  return (
    process.env.PAYMENT_PROOF_SECRET ||
    process.env.STRIPE_TEST_SECRET_KEY ||
    process.env.STRIPE_LIVE_SECRET_KEY ||
    fallbackProofSecret
  );
}

function createConfirmationProof(paymentIntentId, email, livemode) {
  return crypto
    .createHmac('sha256', getProofSecret())
    .update(`${paymentIntentId}:${(email || '').toLowerCase()}:${livemode ? 'live' : 'test'}`)
    .digest('hex');
}

function verifyConfirmationProof(proof, paymentIntentId, email, livemode) {
  if (!proof || typeof proof !== 'string') return false;
  const expected = createConfirmationProof(paymentIntentId, email, livemode);
  if (proof.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(proof), Buffer.from(expected));
}

module.exports = {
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
};
