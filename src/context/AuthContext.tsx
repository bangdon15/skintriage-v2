import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import type { UserRole } from '../types/database';

export interface PortalProviderInfo {
  name: string;
  credentials: string | null;
  phone: string | null;
  officeAddress: string | null;
  practiceName: string | null;
  bookingLinkInPerson: string | null;
  bookingLinkTelehealth: string | null;
  customerServiceEmail: string | null;
  materialsLinks: Array<{ title: string; url: string; kind: string }>;
}

export interface PortalSubmissionItem {
  id: string;
  trackingId: string;
  parentSubmissionId: string | null;
  parentTrackingId: string | null;
  isRetake: boolean;
  rawStatus: string;
  status: string;
  assessment: 'suspicious' | 'not_suspicious' | 'retake' | null;
  assessmentLabel: string;
  assessmentNextStep?: string | null;
  followupMonths: number | null;
  followupDueAt: string | null;
  consumerDecision: string | null;
  consumerDecisionAt: string | null;
  consumerDecisionNotes: string | null;
  consumerViewedAt: string | null;
  contactStatus: string;
  lesionLocation: string | null;
  date: string;
  createdAt: string;
  reviewedAt: string | null;
  notes: string;
  hasPhotos: boolean;
  photoCount: number;
  assignedDermId: string | null;
  provider: PortalProviderInfo | null;
}

export interface ProfilePiiData {
  firstName: string;
  lastName: string;
  phone: string;
  dob: string;
  zip: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  user: User | null;
  session: Session | null;
  accessToken: string | null;
  role: UserRole | null;
  mustChangePassword: boolean;
  creditsRemaining: number;
  submissions: PortalSubmissionItem[];
  profilePii: ProfilePiiData | null;
  loginModalOpen: boolean;
  loginModalInitialTab: 'patient' | 'provider';
  loginModalInitialView: 'signin' | 'signup';
  openLoginModal: (opts?: { tab?: 'patient' | 'provider'; view?: 'signin' | 'signup' }) => void;
  closeLoginModal: () => void;
  refreshPortal: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  sendOtp: (email: string) => Promise<AuthResult>;
  resetPassword: (email: string) => Promise<AuthResult>;
  completeFirstTimePassword: (newPassword: string) => Promise<AuthResult>;
  updateProfilePii: (pii: ProfilePiiData) => Promise<AuthResult>;
  recordSubmissionAction: (
    trackingId: string,
    payload:
      | { action: 'mark_viewed' }
      | {
          action: 'record_decision';
          decision: 'booked_provider' | 'own_provider' | 'followup_scheduled' | 'viewed_resources';
          notes?: string;
        }
  ) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const configured = isSupabaseConfigured();
  const [loading, setLoading] = useState(configured);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [creditsRemaining, setCreditsRemaining] = useState(0);
  const [submissions, setSubmissions] = useState<PortalSubmissionItem[]>([]);
  const [profilePii, setProfilePii] = useState<ProfilePiiData | null>(null);

  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginModalInitialTab, setLoginModalInitialTab] = useState<'patient' | 'provider'>('patient');
  const [loginModalInitialView, setLoginModalInitialView] = useState<'signin' | 'signup'>('signin');

  const fetchPortalWithToken = useCallback(async (token: string | null): Promise<UserRole | null> => {
    if (!token) {
      setRole(null);
      setMustChangePassword(false);
      setCreditsRemaining(0);
      setSubmissions([]);
      setProfilePii(null);
      return null;
    }

    try {
      const resp = await fetch('/api/me/portal', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) {
        setRole((prev) => prev || 'patient');
        return 'patient';
      }
      const data = await resp.json();
      if (data && data.ok) {
        const detectedRole = (data.user?.role as UserRole) || 'patient';
        // Admin sessions live strictly inside /admin's isolated auth client —
        // clear any stale admin token from the public site client so "/" stays clean.
        if (detectedRole === 'admin') {
          const sb = getSupabaseClient();
          if (sb) {
            await sb.auth.signOut({ scope: 'local' });
          }
          setSession(null);
          setUser(null);
          setRole(null);
          setMustChangePassword(false);
          setCreditsRemaining(0);
          setSubmissions([]);
          setProfilePii(null);
          return 'admin';
        }
        setRole(detectedRole);
        setMustChangePassword(Boolean(data.user?.mustChangePassword));
        setCreditsRemaining(typeof data.creditsRemaining === 'number' ? data.creditsRemaining : 0);
        setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
        setProfilePii(data.profilePii || null);
        return detectedRole;
      } else {
        setRole((prev) => prev || 'patient');
        return 'patient';
      }
    } catch {
      setRole((prev) => prev || 'patient');
      return 'patient';
    }
  }, []);

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) {
      setLoading(false);
      return;
    }

    let active = true;
    sb.auth.getSession().then(({ data }) => {
      if (!active) return;
      const nextSession = data.session || null;
      setSession(nextSession);
      setUser(nextSession?.user || null);
      setLoading(false);
      void fetchPortalWithToken(nextSession?.access_token || null);
    });

    const { data: sub } = sb.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession || null);
      setUser(nextSession?.user || null);
      setLoading(false);
      if (event === 'PASSWORD_RECOVERY') {
        setMustChangePassword(true);
      }
      // Avoid racing portal fetches during password updates (completeFirstTimePassword handles refresh cleanly)
      if (event !== 'USER_UPDATED') {
        void fetchPortalWithToken(nextSession?.access_token || null);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [fetchPortalWithToken]);

  const refreshPortal = useCallback(async () => {
    await fetchPortalWithToken(session?.access_token || null);
  }, [fetchPortalWithToken, session?.access_token]);

  const openLoginModal = useCallback(
    (opts?: { tab?: 'patient' | 'provider'; view?: 'signin' | 'signup' }) => {
      setLoginModalInitialTab(opts?.tab || 'patient');
      setLoginModalInitialView(opts?.view || 'signin');
      setLoginModalOpen(true);
    },
    []
  );

  const closeLoginModal = useCallback(() => {
    setLoginModalOpen(false);
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Authentication service is not configured yet.' };
    }
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    if (data.session?.access_token) {
      setSession(data.session);
      setUser(data.session.user);
      const detectedRole = await fetchPortalWithToken(data.session.access_token);
      if (detectedRole === 'admin') {
        return { ok: false, error: 'Administrator accounts sign in separately at /admin.' };
      }
    }
    return { ok: true };
  }, [fetchPortalWithToken]);

  const signUp = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Authentication service is not configured yet.' };
    }
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/my-screenings`
      }
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const needsEmailConfirmation = !data.session;
    return { ok: true, needsEmailConfirmation };
  }, []);

  const sendOtp = useCallback(async (email: string): Promise<AuthResult> => {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Authentication service is not configured yet.' };
    }
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/my-screenings`
      }
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  }, []);

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    const sb = getSupabaseClient();
    if (!sb) {
      return { ok: false, error: 'Authentication service is not configured yet.' };
    }
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/my-screenings?setup=1`
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  }, []);

  const completeFirstTimePassword = useCallback(
    async (newPassword: string): Promise<AuthResult> => {
      const sb = getSupabaseClient();
      if (!sb) {
        return { ok: false, error: 'Authentication service is not configured.' };
      }
      if (newPassword.length < 8) {
        return { ok: false, error: 'Please choose a password of at least 8 characters.' };
      }
      try {
        const { error } = await sb.auth.updateUser({ password: newPassword });
        if (error) {
          return { ok: false, error: error.message };
        }
        const token =
          session?.access_token ||
          (await sb.auth.getSession().then((r) => r.data.session?.access_token || null).catch(() => null));

        if (token) {
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 6000);
          try {
            await fetch('/api/me/password-changed', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              },
              signal: controller.signal
            });
          } catch {
            // Non-fatal: password is already updated on auth server
          } finally {
            window.clearTimeout(timeoutId);
          }
        }

        setMustChangePassword(false);
        // Refresh portal state in the background so UI unlocks immediately without blocking
        if (token) {
          void fetchPortalWithToken(token);
        }
        return { ok: true };
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to update password right now. Please try again.';
        return { ok: false, error: message };
      }
    },
    [session?.access_token, fetchPortalWithToken]
  );

  const updateProfilePii = useCallback(
    async (pii: ProfilePiiData): Promise<AuthResult> => {
      const token = session?.access_token;
      if (!token) {
        return { ok: false, error: 'Please sign in first.' };
      }
      try {
        const resp = await fetch('/api/me/profile-pii', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(pii)
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          return { ok: false, error: data.error || 'Could not update encrypted contact profile.' };
        }
        await fetchPortalWithToken(token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while saving profile.' };
      }
    },
    [session?.access_token, fetchPortalWithToken]
  );

  const recordSubmissionAction = useCallback(
    async (
      trackingId: string,
      payload:
        | { action: 'mark_viewed' }
        | {
            action: 'record_decision';
            decision: 'booked_provider' | 'own_provider' | 'followup_scheduled' | 'viewed_resources';
            notes?: string;
          }
    ): Promise<AuthResult> => {
      const token = session?.access_token;
      if (!token) return { ok: false, error: 'Sign in required.' };
      try {
        const resp = await fetch('/api/me/submission-action', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ trackingId, ...payload })
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          return { ok: false, error: data.error || 'Unable to record action.' };
        }
        await fetchPortalWithToken(token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while recording action.' };
      }
    },
    [session?.access_token, fetchPortalWithToken]
  );

  const signOut = useCallback(async () => {
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut({ scope: 'local' });
    }
    setSession(null);
    setUser(null);
    setRole(null);
    setMustChangePassword(false);
    setCreditsRemaining(0);
    setSubmissions([]);
    setProfilePii(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured,
        loading,
        user,
        session,
        accessToken: session?.access_token || null,
        role,
        mustChangePassword,
        creditsRemaining,
        submissions,
        profilePii,
        loginModalOpen,
        loginModalInitialTab,
        loginModalInitialView,
        openLoginModal,
        closeLoginModal,
        refreshPortal,
        signIn,
        signUp,
        sendOtp,
        resetPassword,
        completeFirstTimePassword,
        updateProfilePii,
        recordSubmissionAction,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
