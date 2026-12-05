'use client';

/**
 * Session state for the whole app.
 *
 * Bootstrap: GET /auth/me with the httpOnly access-token cookie. If it
 * comes back 401, we attempt one silent POST /auth/refresh (the refresh
 * cookie lives on its own path) and retry — so users stay logged in
 * across access-token expiry without seeing a login screen.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { UserRole, UserDTO } from '@recruit/shared-types';
import { apiFetch, ApiError } from '@/services/api-client';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: Extract<UserRole, 'jobseeker' | 'employer'>;
}

interface AuthContextValue {
  user: UserDTO | null;
  /** True until the initial session check finishes. */
  loading: boolean;
  login: (email: string, password: string) => Promise<UserDTO>;
  register: (input: RegisterInput) => Promise<UserDTO>;
  logout: () => Promise<void>;
  reload: () => Promise<UserDTO | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async (): Promise<UserDTO | null> => {
    try {
      const me = await apiFetch<UserDTO>('/auth/me');
      setUser(me);
      return me;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Access token missing/expired — try one silent refresh.
        try {
          await apiFetch('/auth/refresh', { method: 'POST' });
          const me = await apiFetch<UserDTO>('/auth/me');
          setUser(me);
          return me;
        } catch {
          // fall through — genuinely unauthenticated
        }
      }
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    void reload().finally(() => setLoading(false));
  }, [reload]);

  const login = useCallback(async (email: string, password: string): Promise<UserDTO> => {
    const result = await apiFetch<UserDTO>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(result);
    return result;
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<UserDTO> => {
    const result = await apiFetch<UserDTO>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setUser(result);
    return result;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, reload }),
    [user, loading, login, register, logout, reload],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
