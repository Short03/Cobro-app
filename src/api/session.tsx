import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { cancelReminders } from '@/notifications/scheduler';

import { ApiError, auth, setSessionLostHandler } from './client';

/**
 * - loading: checking the saved session at startup
 * - offline: there is a saved session but no connection to confirm it (retry)
 * - signedOut: login screen
 * - signedIn: real data from the server
 * - demo: sample data in memory, no account (for showing the app to other sellers)
 */
export type SessionStatus = 'loading' | 'offline' | 'signedOut' | 'signedIn' | 'demo';

interface SessionValue {
  status: SessionStatus;
  signIn: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, businessName: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  enterDemo: () => void;
  retry: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading');

  // Signed out (or the account is gone): her reminders must not keep firing on this phone.
  useEffect(() => {
    if (status === 'signedOut') cancelReminders().catch(() => {});
  }, [status]);

  // Only setState in the promise callbacks: the effect below starts already in 'loading'.
  const check = useCallback(() => auth.restore()
    .then((ok) => setStatus(ok ? 'signedIn' : 'signedOut'))
    .catch((error) => setStatus(error instanceof ApiError && error.code === 'network.offline' ? 'offline' : 'signedOut')), []);

  const restore = useCallback(() => {
    setStatus('loading');
    check();
  }, [check]);

  useEffect(() => {
    check();
    // The refresh token expired or was revoked (logged out elsewhere, account deleted).
    setSessionLostHandler(() => setStatus('signedOut'));
  }, [check]);

  const value = useMemo<SessionValue>(() => ({
    status,
    signIn: async (email, password) => {
      await auth.login(email.trim(), password);
      setStatus('signedIn');
    },
    register: async (email, password, businessName) => {
      await auth.register(email.trim(), password, businessName.trim());
      setStatus('signedIn');
    },
    signOut: async () => {
      if (status === 'signedIn') await auth.logout();
      setStatus('signedOut');
    },
    deleteAccount: async (password) => {
      await auth.deleteAccount(password);
      setStatus('signedOut');
    },
    enterDemo: () => setStatus('demo'),
    retry: restore,
  }), [status, restore]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
