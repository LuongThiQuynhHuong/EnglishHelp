import { randomBytes } from 'node:crypto';

import { MS_PER_DAY, SESSION_REFRESH_INTERVAL_MS } from '../../config/constants.js';
import type { Logger } from '../../lib/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { CurrentUser } from '../../shared/http/currentUser.js';

import type { AuthRepository, UserRecord } from './auth.repository.js';
import {
  emailSchema,
  type GoogleInput,
  type LoginInput,
  type RegisterInput,
} from './auth.schemas.js';
import type { GoogleIdentity, GoogleVerifier } from './googleVerifier.js';
import { hashPassword, verifyPassword } from './password.js';
import { generateSessionToken, hashSessionToken } from './sessionToken.js';

/** A started session: the raw token goes into the cookie, only its hash is stored. */
export interface SessionStart {
  user: CurrentUser;
  token: string;
  expiresAt: Date;
}

export interface Authenticated {
  user: CurrentUser;
  /** Set when the session was extended, so the cookie lifetime can be extended too. */
  refreshedUntil: Date | null;
}

export interface AuthService {
  register(input: RegisterInput): Promise<SessionStart>;
  login(input: LoginInput): Promise<SessionStart>;
  /**
   * Signs in with a Google ID token, creating the account on first use. An existing account with
   * the same verified email is linked to the Google identity.
   */
  loginWithGoogle(input: GoogleInput): Promise<SessionStart>;
  /** Ends the session behind this token. Unknown tokens are ignored. */
  logout(token: string): Promise<void>;
  /** The user behind a session token, or null when it is unknown or expired. */
  authenticate(token: string): Promise<Authenticated | null>;
}

export interface AuthServiceDeps {
  repository: AuthRepository;
  /** Null when GOOGLE_CLIENT_ID is not set: Google sign-in is then switched off. */
  googleVerifier: GoogleVerifier | null;
  sessionTtlDays: number;
  now: () => Date;
  logger: Logger;
}

export function createAuthService({
  repository,
  googleVerifier,
  sessionTtlDays,
  now,
  logger,
}: AuthServiceDeps): AuthService {
  // A real hash of a random password: verifying against it takes as long as a real check, so an
  // unknown email is not distinguishable from a wrong password by response time.
  let decoyHash: Promise<string> | undefined;
  const getDecoyHash = (): Promise<string> => {
    decoyHash ??= hashPassword(randomBytes(16).toString('hex'));
    return decoyHash;
  };

  const ttlMs = sessionTtlDays * MS_PER_DAY;

  async function startSession(user: UserRecord): Promise<SessionStart> {
    const token = generateSessionToken();
    const expiresAt = new Date(now().getTime() + ttlMs);
    await repository.createSession({
      userId: user.id,
      tokenHash: hashSessionToken(token),
      expiresAt,
    });
    return { user: toCurrentUser(user), token, expiresAt };
  }

  async function resolveGoogleUser(identity: GoogleIdentity, retry = true): Promise<UserRecord> {
    const known = await repository.findUserByGoogleSub(identity.sub);
    if (known !== null) return known;

    // A Google email can only be trusted (to link or to create an account) once Google has
    // verified it; otherwise anyone could claim someone else's address.
    if (!identity.emailVerified) {
      throw new AppError('GOOGLE_EMAIL_UNVERIFIED', 'Google has not verified this email address');
    }
    const email = emailSchema.safeParse(identity.email);
    if (!email.success) {
      throw new AppError('GOOGLE_TOKEN_INVALID', 'The Google sign-in token is not valid');
    }

    const existing = await repository.findUserByEmail(email.data);
    if (existing !== null) {
      // Already this person's account: a simultaneous sign-in created it after our lookup by
      // Google id above found nothing.
      if (existing.googleSub === identity.sub) return existing;
      // The account already belongs to a different Google identity: never take it over.
      if (existing.googleSub !== null) {
        throw new AppError('EMAIL_TAKEN', 'An account with this email already exists');
      }
      const linked = await repository.linkGoogleSub(existing.id, identity.sub);
      if (linked === null) {
        throw new AppError('EMAIL_TAKEN', 'An account with this email already exists');
      }
      logger.info({ userId: linked.id }, 'Linked a Google identity to an existing account');
      return linked;
    }

    const created = await repository.createUser({
      email: email.data,
      passwordHash: null,
      googleSub: identity.sub,
    });
    if (created === null) {
      // Lost a race with a simultaneous sign-in for the same person: look again once.
      if (retry) return resolveGoogleUser(identity, false);
      throw new AppError('EMAIL_TAKEN', 'An account with this email already exists');
    }
    if (created.adoptedLegacyData) {
      logger.info({ userId: created.user.id }, 'First account adopted the pre-existing data');
    }
    return created.user;
  }

  return {
    async register({ email, password }) {
      const created = await repository.createUser({
        email,
        passwordHash: await hashPassword(password),
      });
      if (created === null) {
        throw new AppError('EMAIL_TAKEN', 'An account with this email already exists');
      }
      if (created.adoptedLegacyData) {
        logger.info({ userId: created.user.id }, 'First account adopted the pre-existing data');
      }
      return startSession(created.user);
    },

    async login({ email, password }) {
      const user = await repository.findUserByEmail(email);
      const matches = await verifyPassword(password, user?.passwordHash ?? (await getDecoyHash()));
      if (user === null || !matches) {
        throw new AppError('INVALID_CREDENTIALS', 'Email or password is incorrect');
      }
      return startSession(user);
    },

    async loginWithGoogle({ credential }) {
      if (googleVerifier === null) {
        throw new AppError('GOOGLE_NOT_CONFIGURED', 'Sign in with Google is not configured');
      }
      const identity = await googleVerifier.verify(credential);
      return startSession(await resolveGoogleUser(identity));
    },

    async logout(token) {
      await repository.deleteSessionByTokenHash(hashSessionToken(token));
    },

    async authenticate(token) {
      const session = await repository.findSessionByTokenHash(hashSessionToken(token));
      if (session === null) return null;

      const current = now();
      if (session.expiresAt <= current) {
        await repository.deleteSessionById(session.id);
        return null;
      }

      let refreshedUntil: Date | null = null;
      if (current.getTime() - session.lastUsedAt.getTime() >= SESSION_REFRESH_INTERVAL_MS) {
        refreshedUntil = new Date(current.getTime() + ttlMs);
        await repository.extendSession(session.id, {
          lastUsedAt: current,
          expiresAt: refreshedUntil,
        });
      }
      return { user: toCurrentUser(session.user), refreshedUntil };
    },
  };
}

function toCurrentUser(user: UserRecord): CurrentUser {
  return { id: user.id, email: user.email };
}
