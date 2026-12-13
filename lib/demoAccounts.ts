import { getDemoMode } from './stripeConfig';

/**
 * Official Skin Triage Demo-Mode testing accounts.
 * Strictly available ONLY while DEMO_MODE is ON (Test Mode).
 * Automatically blocked across all APIs and UI when DEMO_MODE is OFF (Live Production).
 */
export const DEMO_ACCOUNT_EMAILS = new Set<string>([
  'demo-doctor@skintriage.org',
  'demo-patient@skintriage.org'
]);

export function isDemoTestEmail(email?: string | null): boolean {
  if (!email) return false;
  return DEMO_ACCOUNT_EMAILS.has(email.trim().toLowerCase());
}

export function isDemoAccountBlockedNow(email?: string | null): boolean {
  return !getDemoMode() && isDemoTestEmail(email);
}
