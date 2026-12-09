import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useEffect, useMemo, type ReactNode } from 'react';

import * as authApi from '@/features/auth/api/authApi';
import { updateSettings } from '@/features/settings/api/settingsApi';
import { i18n } from '@/i18n';
import { toSupportedLanguage } from '@/i18n/languages';
import { ApiError } from '@/shared/api/ApiError';
import { QUERY_KEYS } from '@/shared/api/queryKeys';
import { setUnauthorizedHandler } from '@/shared/api/unauthorized';

const HTTP_UNAUTHORIZED = 401;

/**
 * Forgets everything the previous account loaded (vocabulary, statistics, settings, review
 * options). Without this the next person on the same phone would briefly see the previous
 * person's data. Two queries are kept:
 * - the backend health check: it has nothing to do with the account, and removing it would
 *   flash the "connecting" screen;
 * - the session query itself: the caller overwrites it next. Removing it would detach the
 *   AuthProvider's observer from the cache, so the new user would never reach the screen.
 */
export function clearUserData(queryClient: QueryClient): void {
  const kept = new Set<unknown>([QUERY_KEYS.health[0], QUERY_KEYS.me[0]]);
  queryClient.removeQueries({ predicate: (query) => !kept.has(query.queryKey[0]) });
}

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut' | 'error';

export interface AuthContextValue {
  status: AuthStatus;
  user: authApi.AuthUser | null;
  /** Set when the session check failed for a reason other than "not signed in". */
  error: unknown;
  retry: () => void;
  signIn: (credentials: authApi.Credentials) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  register: (credentials: authApi.Credentials) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/** GET /auth/me, where 401 means "signed out" (null) rather than an error. */
async function fetchCurrentUser(signal: AbortSignal): Promise<authApi.AuthUser | null> {
  try {
    return await authApi.getCurrentUser(signal);
  } catch (error) {
    if (error instanceof ApiError && error.status === HTTP_UNAUTHORIZED) return null;
    throw error;
  }
}

/**
 * Who is signed in, asked from the server (MobileApp/AI/Features/auth.md).
 *
 * The session is an HttpOnly cookie kept by the phone's native cookie jar; the app cannot read it,
 * so "signed in" means GET /auth/me answered 200. The root layout guards the route groups with
 * `status` (Stack.Protected), so signing in or out switches screens without manual navigation.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: QUERY_KEYS.me,
    queryFn: ({ signal }) => fetchCurrentUser(signal),
    staleTime: Infinity,
  });

  const setUser = useCallback(
    (user: authApi.AuthUser | null) => {
      clearUserData(queryClient);
      queryClient.setQueryData(QUERY_KEYS.me, user);
    },
    [queryClient],
  );

  // Several requests can answer 401 at once when a session expires; only the first one finds a
  // signed-in user, so the cache is cleared once.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (queryClient.getQueryData(QUERY_KEYS.me) !== null) setUser(null);
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [queryClient, setUser]);

  const value = useMemo<AuthContextValue>(() => {
    const status: AuthStatus = me.isPending
      ? 'loading'
      : me.isError
        ? 'error'
        : me.data === null
          ? 'signedOut'
          : 'signedIn';
    return {
      status,
      user: me.data ?? null,
      error: me.error,
      retry: () => void me.refetch(),
      signIn: async (credentials) => {
        setUser(await authApi.login(credentials));
      },
      signInWithGoogle: async (idToken) => {
        setUser(await authApi.loginWithGoogle(idToken));
      },
      register: async (credentials) => {
        const user = await authApi.register(credentials);
        // A new account starts in English: keep the language the person just chose on this
        // screen. Best effort; if it fails the app shows the account's default language.
        await updateSettings({ language: toSupportedLanguage(i18n.language) }).catch(
          () => undefined,
        );
        setUser(user);
      },
      signOut: async () => {
        // The server ends the session and clears the cookie. Even if the request fails
        // (offline), local data is dropped and the sign-in screen shown.
        await authApi.logout().catch(() => undefined);
        setUser(null);
      },
    };
  }, [me, setUser]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
