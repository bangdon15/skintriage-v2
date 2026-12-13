import crypto from 'crypto';
import Stripe from 'stripe';
import { getSupabaseAdmin } from './supabaseServer';

export const PRICE_CENTS = 999;
export const CURRENCY = 'usd';
export const CREDITS_PER_PACKAGE = 5;
export const PACKAGE_ID = '5_screenings';

export interface StripeKeyPair {
  livemode: boolean;
  activeMode: 'test' | 'live';
  publishableKey: string;
  secretKey: string;
  webhookSecret: string;
}

export interface PublicStripeStatus {
  demoMode: boolean;
  activeMode: 'test' | 'live';
  livemode: boolean;
  configured: boolean;
  stripeConfigured: {
    test: boolean;
    live: boolean;
    testWebhook: boolean;
    liveWebhook: boolean;
  };
}

let runtimeDemoMode: boolean | null = null;
let lastDemoModeSyncAt = 0;
const DEMO_MODE_SYNC_TTL_MS = 8_000;

function cleanEnvValue(value: string | undefined): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  if (/^(your_|placeholder|xxxx|pk_test_xxx|sk_test_xxx)/i.test(trimmed)) return '';
  return trimmed;
}

export function getDemoMode(): boolean {
  if (runtimeDemoMode !== null) {
    return runtimeDemoMode;
  }
  return (process.env.DEMO_MODE || 'true').toLowerCase() !== 'false';
}

export function setDemoMode(enabled: boolean): boolean {
  runtimeDemoMode = Boolean(enabled);
  lastDemoModeSyncAt = Date.now();
  return runtimeDemoMode;
}

/**
 * Keeps Demo Mode synchronized across separate Vercel serverless containers
 * by reading `admin_settings.demo_mode` from the database (cached 8 seconds).
 */
export async function syncDemoModeFromDb(force = false): Promise<boolean> {
  const now = Date.now();
  if (!force && runtimeDemoMode !== null && now - lastDemoModeSyncAt < DEMO_MODE_SYNC_TTL_MS) {
    return runtimeDemoMode;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return getDemoMode();
  }

  try {
    const { data } = await supabase
      .from('admin_settings')
      .select('value')
      .eq('key', 'demo_mode')
      .maybeSingle();

    if (data && typeof data.value === 'string') {
      runtimeDemoMode = data.value.toLowerCase() !== 'false';
      lastDemoModeSyncAt = now;
      return runtimeDemoMode;
    }
  } catch {
    // Fall back to existing runtime/env flag cleanly if DB is temporarily unreachable
  }

  lastDemoModeSyncAt = now;
  return getDemoMode();
}

export function getKeyPair(demoMode: boolean = getDemoMode()): StripeKeyPair {
  if (demoMode) {
    return {
      livemode: false,
      activeMode: 'test',
      publishableKey: cleanEnvValue(process.env.STRIPE_TEST_PUBLISHABLE_KEY),
      secretKey: cleanEnvValue(process.env.STRIPE_TEST_SECRET_KEY),
      webhookSecret: cleanEnvValue(process.env.STRIPE_TEST_WEBHOOK_SECRET)
    };
  }
  return {
    livemode: true,
    activeMode: 'live',
    publishableKey: cleanEnvValue(process.env.STRIPE_LIVE_PUBLISHABLE_KEY),
    secretKey: cleanEnvValue(process.env.STRIPE_LIVE_SECRET_KEY),
    webhookSecret: cleanEnvValue(process.env.STRIPE_LIVE_WEBHOOK_SECRET)
  };
}

export function getStripeClient(
  demoMode: boolean = getDemoMode()
): { stripe: Stripe; keys: StripeKeyPair } | null {
  const keys = getKeyPair(demoMode);
  if (!keys.publishableKey || !keys.secretKey) {
    return null;
  }
  return {
    stripe: new Stripe(keys.secretKey),
    keys
  };
}

export function getPublicStatus(): PublicStripeStatus {
  const demoMode = getDemoMode();
  const active = getKeyPair(demoMode);
  const testPair = getKeyPair(true);
  const livePair = getKeyPair(false);

  return {
    demoMode,
    activeMode: active.activeMode,
    livemode: active.livemode,
    configured: Boolean(active.publishableKey && active.secretKey),
    stripeConfigured: {
      test: Boolean(testPair.publishableKey && testPair.secretKey),
      live: Boolean(livePair.publishableKey && livePair.secretKey),
      testWebhook: Boolean(testPair.webhookSecret),
      liveWebhook: Boolean(livePair.webhookSecret)
    }
  };
}

function getProofSecret(): string {
  return (
    cleanEnvValue(process.env.PAYMENT_PROOF_SECRET) ||
    cleanEnvValue(process.env.STRIPE_TEST_SECRET_KEY) ||
    cleanEnvValue(process.env.STRIPE_LIVE_SECRET_KEY) ||
    'skintriage-dev-confirmation-secret'
  );
}

export function createConfirmationProof(paymentIntentId: string, livemode: boolean): string {
  const payload = `${paymentIntentId}:${livemode ? 'live' : 'test'}`;
  return crypto.createHmac('sha256', getProofSecret()).update(payload).digest('hex');
}

export function verifyConfirmationProof(
  paymentIntentId: string,
  livemode: boolean,
  proof?: string
): boolean {
  if (!proof || typeof proof !== 'string') return false;
  const expected = createConfirmationProof(paymentIntentId, livemode);
  const bufA = Buffer.from(expected, 'utf8');
  const bufB = Buffer.from(proof.trim(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
