import type { Response } from 'express';

/** The signed-in account, as handlers see it. The password hash never leaves the auth module. */
export interface CurrentUser {
  id: string;
  email: string;
}

const LOCALS_KEY = 'currentUser';

/** Called only by the `requireAuth` middleware. */
export function setCurrentUser(res: Response, user: CurrentUser): void {
  res.locals[LOCALS_KEY] = user;
}

/**
 * The signed-in user. Only valid on routes mounted behind `requireAuth`; reaching it without one
 * is a wiring bug, not a client error, so it throws a plain Error (becomes a 500).
 */
export function getCurrentUser(res: Response): CurrentUser {
  const user = res.locals[LOCALS_KEY] as CurrentUser | undefined;
  if (user === undefined) {
    throw new Error('getCurrentUser called on a route without requireAuth');
  }
  return user;
}

export function getUserId(res: Response): string {
  return getCurrentUser(res).id;
}
