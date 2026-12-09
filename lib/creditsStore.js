/**
 * Temporary in-memory credit ledger (ready to swap for Supabase/TrueVault persistence).
 * Stores fulfillment records keyed by Stripe PaymentIntent ID so webhook + client
 * confirm calls are strictly idempotent and separate Test vs Live balances.
 */
const processedPayments = new Map();
const creditBalances = new Map();

function normalizeKey(email, livemode) {
  const safeEmail = (email || 'guest@skintriage.local').trim().toLowerCase();
  return `${livemode ? 'live' : 'test'}:${safeEmail}`;
}

function recordFulfillment({ paymentIntentId, email, credits, livemode, source }) {
  if (!paymentIntentId) return { alreadyProcessed: false, totalCredits: 0 };
  if (processedPayments.has(paymentIntentId)) {
    const existing = processedPayments.get(paymentIntentId);
    const total = creditBalances.get(normalizeKey(existing.email, existing.livemode)) || 0;
    return { alreadyProcessed: true, totalCredits: total, record: existing };
  }

  const key = normalizeKey(email, livemode);
  const current = creditBalances.get(key) || 0;
  const nextTotal = current + (Number(credits) || 0);
  creditBalances.set(key, nextTotal);

  const record = {
    paymentIntentId,
    email: email || '',
    credits: Number(credits) || 0,
    livemode: Boolean(livemode),
    source: source || 'confirm',
    fulfilledAt: new Date().toISOString()
  };
  processedPayments.set(paymentIntentId, record);

  return { alreadyProcessed: false, totalCredits: nextTotal, record };
}

function getCredits(email, livemode) {
  return creditBalances.get(normalizeKey(email, livemode)) || 0;
}

module.exports = {
  recordFulfillment,
  getCredits
};
