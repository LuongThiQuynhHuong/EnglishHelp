import type { AuthProvider } from '@refinedev/core';
import type { QueryClient } from '@tanstack/react-query';

import { AUTH_ROUTES, ROUTES } from '@/config/constants.ts';
import { i18n, translateDynamic } from '@/i18n/index.ts';
import { toSupportedLanguage } from '@/i18n/languages.ts';
import { updateSettings } from '@/features/settings/api/settingsApi.ts';
import { getErrorMessage } from '@/shared/api/errorMessages.ts';
import { QUERY_KEYS } from '@/shared/api/queryKeys.ts';

import * as authApi from './api/authApi.ts';

/**
 * Forgets everything the previous account loaded (vocabulary, statistics, settings, review
 * options, Refine's auth state). Without this the next person on the same browser would briefly
 * see the previous person's data. Only the backend health check is kept: it has nothing to do
 * with the account, and removing it would flash the "connecting" screen.
 */
export function clearUserData(queryClient: QueryClient): void {
  const [health] = QUERY_KEYS.health;
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== health });
}

/** What the Google button passes to `useLogin`: the ID token, not an email and password. */
export interface GoogleLoginParams {
  credential: string;
}

/** The methods this provider implements (Refine's type marks some of them optional). */
type ImplementedAuthProvider = AuthProvider &
  Required<
    Pick<AuthProvider, 'login' | 'register' | 'logout' | 'check' | 'getIdentity' | 'onError'>
  >;

/** Refine's login/register screens show `name` as the title and `message` as the text. */
function failure(titleKey: string, error: unknown) {
  return {
    success: false,
    error: { name: translateDynamic(titleKey), message: getErrorMessage(error) },
  };
}

/**
 * Refine auth provider on top of the cookie session. Refine uses it for `<Authenticated>` (route
 * guard), `useLogin` / `useRegister` / `useLogout`, and to show the Log out item in the menu.
 * The session itself lives in an HttpOnly cookie that scripts cannot read, so `check` asks the
 * server (GET /auth/me) instead of looking at local state.
 */
export function createAuthProvider(queryClient: QueryClient): ImplementedAuthProvider {
  return {
    async login(params: authApi.Credentials | GoogleLoginParams) {
      try {
        if ('credential' in params) {
          await authApi.loginWithGoogle(params.credential);
        } else {
          await authApi.login({ email: params.email, password: params.password });
        }
      } catch (error) {
        return failure('auth.login.failedTitle', error);
      }
      clearUserData(queryClient);
      return { success: true, redirectTo: ROUTES.home };
    },

    async register({ email, password }: authApi.Credentials) {
      try {
        await authApi.register({ email, password });
      } catch (error) {
        return failure('auth.register.failedTitle', error);
      }
      clearUserData(queryClient);
      // A new account starts in English: keep the language the person just chose on this screen.
      // Best effort; if it fails the app simply shows the account's default language.
      await updateSettings({ language: toSupportedLanguage(i18n.language) }).catch(() => undefined);
      return { success: true, redirectTo: ROUTES.home };
    },

    async logout() {
      // The server ends the session and clears the cookie. Even if the request fails (offline),
      // the local data is dropped and the login screen shown; the cookie then expires on its own.
      await authApi.logout().catch(() => undefined);
      clearUserData(queryClient);
      return { success: true, redirectTo: AUTH_ROUTES.login };
    },

    async check() {
      try {
        await authApi.getCurrentUser();
        return { authenticated: true };
      } catch {
        return { authenticated: false, redirectTo: AUTH_ROUTES.login };
      }
    },

    getIdentity() {
      return authApi.getCurrentUser();
    },

    // A 401 from any request is handled once, centrally (UnauthorizedRedirect), because most
    // requests do not go through Refine's data hooks. Nothing to do per hook here.
    onError() {
      return Promise.resolve({});
    },
  };
}
