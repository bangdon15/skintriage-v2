import { getSupabaseAdmin } from './supabaseServer';

export interface FulfillmentInput {
  paymentIntentId: string;
  userId?: string | null;
  email?: string;
  credits?: number;
  livemode: boolean;
  source?: 'confirm' | 'webhook';
}

export interface FulfillmentRecord {
  paymentIntentId: string;
  userId?: string | null;
  email: string;
  credits: number;
  livemode: boolean;
  source: 'confirm' | 'webhook';
  fulfilledAt: string;
}

export interface FulfillmentResult {
  alreadyFulfilled: boolean;
  totalCredits: number;
  record: FulfillmentRecord;
}

const creditBalances = new Map<string, number>();
const processedIntents = new Map<string, FulfillmentRecord>();

function normalizeEmail(email?: string | null): string {
  return (email || 'guest@skintriage.org').trim().toLowerCase();
}

function balanceKey(email: string, livemode: boolean): string {
  return `${livemode ? 'live' : 'test'}:${normalizeEmail(email)}`;
}

export function getCredits(email: string, livemode: boolean): number {
  return creditBalances.get(balanceKey(email, livemode)) || 0;
}

export async function getPersistedCredits(
  userId: string | null,
  email: string | null,
  livemode: boolean
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const normalized = normalizeEmail(email);

  if (supabase) {
    try {
      if (userId) {
        const { data: byUser } = await supabase
          .from('user_credits')
          .select('credits_remaining')
          .eq('user_id', userId)
          .eq('livemode', livemode)
          .maybeSingle();
        if (byUser && typeof byUser.credits_remaining === 'number') {
          return byUser.credits_remaining;
        }
      }
      if (email) {
        const { data: byEmail } = await supabase
          .from('user_credits')
          .select('id, user_id, credits_remaining')
          .eq('email', normalized)
          .eq('livemode', livemode)
          .maybeSingle();
        if (byEmail && typeof byEmail.credits_remaining === 'number') {
          // Link user_id automatically if user purchased before creating account
          if (userId && !byEmail.user_id && byEmail.id) {
            await supabase
              .from('user_credits')
              .update({ user_id: userId, updated_at: new Date().toISOString() })
              .eq('id', byEmail.id);
          }
          return byEmail.credits_remaining;
        }
      }
    } catch (err) {
      console.warn(
        '[creditsStore] Supabase credit lookup skipped:',
        err instanceof Error ? err.message : err
      );
    }
  }

  return email ? getCredits(normalized, livemode) : 0;
}

export async function consumeCredit(
  userId: string | null,
  email: string | null,
  livemode: boolean
): Promise<{ consumed: boolean; remaining: number }> {
  const supabase = getSupabaseAdmin();
  const normalized = normalizeEmail(email);

  if (supabase) {
    try {
      let row: { id: string; credits_remaining: number } | null = null;
      if (userId) {
        const { data } = await supabase
          .from('user_credits')
          .select('id, credits_remaining')
          .eq('user_id', userId)
          .eq('livemode', livemode)
          .maybeSingle();
        if (data?.id) row = data as { id: string; credits_remaining: number };
      }
      if (!row && email) {
        const { data } = await supabase
          .from('user_credits')
          .select('id, credits_remaining')
          .eq('email', normalized)
          .eq('livemode', livemode)
          .maybeSingle();
        if (data?.id) row = data as { id: string; credits_remaining: number };
      }
      if (row && row.credits_remaining > 0) {
        const next = row.credits_remaining - 1;
        await supabase
          .from('user_credits')
          .update({
            credits_remaining: next,
            ...(userId ? { user_id: userId } : {}),
            updated_at: new Date().toISOString()
          })
          .eq('id', row.id);
        creditBalances.set(balanceKey(normalized, livemode), next);
        return { consumed: true, remaining: next };
      }
    } catch (err) {
      console.warn(
        '[creditsStore] Supabase consumeCredit failed:',
        err instanceof Error ? err.message : err
      );
    }
  }

  const key = balanceKey(normalized, livemode);
  const current = creditBalances.get(key) || 0;
  if (current > 0) {
    creditBalances.set(key, current - 1);
    return { consumed: true, remaining: current - 1 };
  }
  return { consumed: false, remaining: 0 };
}

export async function recordFulfillment({
  paymentIntentId,
  userId = null,
  email,
  credits = 5,
  livemode,
  source = 'confirm'
}: FulfillmentInput): Promise<FulfillmentResult> {
  const normalized = normalizeEmail(email);
  const existing = processedIntents.get(paymentIntentId);
  if (existing) {
    return {
      alreadyFulfilled: true,
      totalCredits: getCredits(existing.email, existing.livemode),
      record: existing
    };
  }

  const key = balanceKey(normalized, livemode);
  const nextTotal = (creditBalances.get(key) || 0) + credits;
  creditBalances.set(key, nextTotal);

  const record: FulfillmentRecord = {
    paymentIntentId,
    userId,
    email: normalized,
    credits,
    livemode,
    source,
    fulfilledAt: new Date().toISOString()
  };
  processedIntents.set(paymentIntentId, record);

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const { data: existingRow } = await supabase
        .from('payment_records')
        .select('payment_intent_id')
        .eq('payment_intent_id', paymentIntentId)
        .maybeSingle();

      if (!existingRow) {
        await supabase.from('payment_records').insert({
          payment_intent_id: paymentIntentId,
          user_id: userId,
          email: normalized,
          credits,
          livemode,
          source,
          fulfilled_at: record.fulfilledAt
        });

        const { data: creditRow } = await supabase
          .from('user_credits')
          .select('id, user_id, credits_remaining')
          .eq('email', normalized)
          .eq('livemode', livemode)
          .maybeSingle();

        const dbTotal = ((creditRow?.credits_remaining as number | undefined) || 0) + credits;
        if (creditRow?.id) {
          await supabase
            .from('user_credits')
            .update({
              credits_remaining: dbTotal,
              ...(userId && !creditRow.user_id ? { user_id: userId } : {}),
              updated_at: record.fulfilledAt
            })
            .eq('id', creditRow.id);
        } else {
          await supabase.from('user_credits').insert({
            user_id: userId,
            email: normalized,
            livemode,
            credits_remaining: dbTotal,
            updated_at: record.fulfilledAt
          });
        }
        creditBalances.set(key, dbTotal);
      }
    } catch (err) {
      console.warn(
        '[creditsStore] Supabase persistence skipped/failed:',
        err instanceof Error ? err.message : err
      );
    }
  }

  return {
    alreadyFulfilled: false,
    totalCredits: creditBalances.get(key) || nextTotal,
    record
  };
}
