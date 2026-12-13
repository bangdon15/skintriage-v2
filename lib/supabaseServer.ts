import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  configured: boolean;
  adminConfigured: boolean;
}

export function getSupabaseEnv(): SupabaseEnvConfig {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  return {
    url,
    anonKey,
    serviceRoleKey,
    configured: Boolean(url && (anonKey || serviceRoleKey)),
    adminConfigured: Boolean(url && serviceRoleKey)
  };
}

let cachedAdmin: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env.adminConfigured) return null;
  if (!cachedAdmin) {
    cachedAdmin = createClient(env.url, env.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return cachedAdmin;
}

interface VerifiedUserCacheEntry {
  userId: string;
  email?: string;
  expiresAt: number;
}

const VERIFY_USER_TTL_MS = 30_000;
const verifiedUserCache = new Map<string, VerifiedUserCacheEntry>();

function parseJwtExpMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function verifyBearerUser(
  authHeader?: string
): Promise<{ userId: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const now = Date.now();
  const tokenKey = crypto.createHash('sha256').update(token).digest('hex');
  const cached = verifiedUserCache.get(tokenKey);
  if (cached && cached.expiresAt > now) {
    return { userId: cached.userId, email: cached.email };
  }

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) {
    verifiedUserCache.delete(tokenKey);
    return null;
  }

  const jwtExpMs = parseJwtExpMs(token);
  const expiresAt = jwtExpMs ? Math.min(now + VERIFY_USER_TTL_MS, jwtExpMs) : now + VERIFY_USER_TTL_MS;
  if (expiresAt > now) {
    if (verifiedUserCache.size > 500) {
      const oldestKey = verifiedUserCache.keys().next().value;
      if (oldestKey) verifiedUserCache.delete(oldestKey);
    }
    verifiedUserCache.set(tokenKey, {
      userId: data.user.id,
      email: data.user.email,
      expiresAt
    });
  }

  return {
    userId: data.user.id,
    email: data.user.email
  };
}
