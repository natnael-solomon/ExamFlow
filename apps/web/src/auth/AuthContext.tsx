import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AuthenticatedUser, Role } from '@exam/contracts';
import { fetchAccessToken, setAccessToken } from '../lib/api';

const ROLES: readonly Role[] = ['instructor', 'student'];

interface AuthContextValue {
  user: AuthenticatedUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthenticatedUser>;
  signup: (name: string, email: string, password: string) => Promise<AuthenticatedUser>;
  logout: () => Promise<void>;
}

interface AuthUserPayload {
  id: string;
  name: string;
  email: string;
  role?: string;
}

function toAuthenticatedUser(raw: AuthUserPayload): AuthenticatedUser {
  const role: Role =
    typeof raw.role === 'string' && (ROLES as readonly string[]).includes(raw.role)
      ? (raw.role as Role)
      : 'student';
  return { id: raw.id, name: raw.name, email: raw.email, role };
}

/** Calls a Better Auth endpoint and normalizes its JSON error body into an Error. */
async function authRequest<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: 'include',
      ...init,
      headers: {
        accept: 'application/json',
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  const text = await response.text();
  let data: unknown;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = undefined;
    }
  }
  if (!response.ok) {
    const body = data as { message?: string; error?: string } | undefined;
    throw new Error(body?.message ?? body?.error ?? `Request failed (${response.status})`);
  }
  return data as T;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await authRequest<{ user?: AuthUserPayload } | null>('/api/auth/get-session', {
          method: 'GET',
        });
        if (data?.user) {
          const token = await fetchAccessToken();
          if (!cancelled && token) {
            setUser(toAuthenticatedUser(data.user));
          }
        }
      } catch {
        // No active session; the login page is shown.
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    const onUnauthorized = () => {
      setAccessToken(null);
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener('exam:unauthorized', onUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener('exam:unauthorized', onUnauthorized);
    };
  }, [queryClient]);

  const completeSignIn = useCallback(
    async (rawUser: AuthUserPayload): Promise<AuthenticatedUser> => {
      const next = toAuthenticatedUser(rawUser);
      const token = await fetchAccessToken();
      if (!token) {
        throw new Error('Signed in, but an access token could not be issued. Please try again.');
      }
      queryClient.clear();
      setUser(next);
      return next;
    },
    [queryClient],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await authRequest<{ user: AuthUserPayload }>('/api/auth/sign-in/email', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      return completeSignIn(data.user);
    },
    [completeSignIn],
  );

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      // Sign-up always creates a student account; the role cannot be chosen from the client.
      const data = await authRequest<{ user: AuthUserPayload }>('/api/auth/sign-up/email', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      return completeSignIn(data.user);
    },
    [completeSignIn],
  );

  const logout = useCallback(async () => {
    try {
      await authRequest('/api/auth/sign-out', { method: 'POST', body: JSON.stringify({}) });
    } catch {
      // The local session is cleared even if the server call fails.
    }
    setAccessToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, signup, logout }),
    [user, loading, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
