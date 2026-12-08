import { apiRequest } from '@/shared/api/httpClient.ts';

/** The signed-in account (Backend/AI/Features/auth.md). The password never comes back. */
export interface AuthUser {
  id: string;
  email: string;
}

export interface Credentials {
  email: string;
  password: string;
}

/** The current session's user, or an ApiError with status 401 when signed out. */
export async function getCurrentUser(signal?: AbortSignal): Promise<AuthUser> {
  return (await apiRequest<AuthUser>('/auth/me', { signal })).data;
}

export async function register(credentials: Credentials): Promise<AuthUser> {
  return (await apiRequest<AuthUser>('/auth/register', { method: 'POST', body: credentials })).data;
}

export async function login(credentials: Credentials): Promise<AuthUser> {
  return (await apiRequest<AuthUser>('/auth/login', { method: 'POST', body: credentials })).data;
}

/**
 * Register or sign in with the ID token Google's button returned. The server creates the account
 * on first use, so this is the same call for both pages.
 */
export async function loginWithGoogle(credential: string): Promise<AuthUser> {
  return (await apiRequest<AuthUser>('/auth/google', { method: 'POST', body: { credential } }))
    .data;
}

/** Always succeeds on the server, even without a session. */
export async function logout(): Promise<void> {
  await apiRequest('/auth/logout', { method: 'POST' });
}
