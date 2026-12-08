import { describe, expect, it, vi } from 'vitest';

import { MS_PER_DAY, SESSION_REFRESH_INTERVAL_MS } from '../../config/constants.js';
import { AppError } from '../../shared/errors/AppError.js';

import type { AuthRepository, SessionRecord, UserRecord } from './auth.repository.js';
import { createAuthService } from './auth.service.js';
import type { GoogleIdentity, GoogleVerifier } from './googleVerifier.js';
import { hashSessionToken } from './sessionToken.js';

const START = new Date('2026-12-07T10:00:00.000Z');
const TTL_DAYS = 30;
const PASSWORD = 'correct horse battery staple';

/** In-memory AuthRepository: just enough behaviour to exercise the service rules. */
function createFakeRepository() {
  const users: UserRecord[] = [];
  const sessions: SessionRecord[] = [];
  let adopted = 0;

  const repository: AuthRepository = {
    findUserByEmail: (email) => Promise.resolve(users.find((user) => user.email === email) ?? null),
    findUserByGoogleSub: (googleSub) =>
      Promise.resolve(users.find((user) => user.googleSub === googleSub) ?? null),
    linkGoogleSub: (userId, googleSub) => {
      if (users.some((user) => user.googleSub === googleSub)) return Promise.resolve(null);
      const user = users.find((candidate) => candidate.id === userId);
      if (user === undefined) throw new Error('unknown user');
      user.googleSub = googleSub;
      return Promise.resolve(user);
    },
    createUser: ({ email, passwordHash, googleSub }) => {
      if (
        users.some(
          (user) =>
            user.email === email || (googleSub !== undefined && user.googleSub === googleSub),
        )
      ) {
        return Promise.resolve(null);
      }
      const user: UserRecord = {
        id: `user-${String(users.length + 1)}`,
        email,
        passwordHash,
        googleSub: googleSub ?? null,
        createdAt: START,
      };
      const isFirstUser = users.length === 0;
      users.push(user);
      if (isFirstUser) adopted += 1;
      return Promise.resolve({ user, adoptedLegacyData: isFirstUser });
    },
    createSession: ({ userId, tokenHash, expiresAt }) => {
      const user = users.find((candidate) => candidate.id === userId);
      if (user === undefined) throw new Error('unknown user');
      sessions.push({
        id: `session-${String(sessions.length + 1)}`,
        userId,
        tokenHash,
        expiresAt,
        createdAt: START,
        lastUsedAt: START,
        user,
      });
      return Promise.resolve();
    },
    findSessionByTokenHash: (tokenHash) =>
      Promise.resolve(sessions.find((session) => session.tokenHash === tokenHash) ?? null),
    extendSession: (id, change) => {
      const session = sessions.find((candidate) => candidate.id === id);
      if (session) Object.assign(session, change);
      return Promise.resolve();
    },
    deleteSessionByTokenHash: (tokenHash) => {
      const index = sessions.findIndex((session) => session.tokenHash === tokenHash);
      if (index !== -1) sessions.splice(index, 1);
      return Promise.resolve();
    },
    deleteSessionById: (id) => {
      const index = sessions.findIndex((session) => session.id === id);
      if (index !== -1) sessions.splice(index, 1);
      return Promise.resolve();
    },
  };
  return { repository, users, sessions, adoptedCount: () => adopted };
}

const GOOGLE_ANN: GoogleIdentity = {
  sub: 'google-ann',
  email: 'ann@example.test',
  emailVerified: true,
};

function setup() {
  const fake = createFakeRepository();
  const clock = { current: START };
  const logger = { info: vi.fn() } as never;
  // The verifier is faked: the credential is just the name of the identity it should return.
  const identities = new Map<string, GoogleIdentity>([['ann', GOOGLE_ANN]]);
  const googleVerifier: GoogleVerifier = {
    verify: (credential) => {
      const identity = identities.get(credential);
      if (identity === undefined) {
        return Promise.reject(new AppError('GOOGLE_TOKEN_INVALID'));
      }
      return Promise.resolve(identity);
    },
  };
  const service = createAuthService({
    repository: fake.repository,
    googleVerifier,
    sessionTtlDays: TTL_DAYS,
    now: () => clock.current,
    logger,
  });
  return {
    ...fake,
    service,
    clock,
    identities,
    logger: logger as { info: ReturnType<typeof vi.fn> },
  };
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(AppError);
  return error as AppError;
}

describe('auth service', () => {
  describe('register', () => {
    it('creates the account, stores only a hash of the password and starts a session', async () => {
      const { service, users, sessions } = setup();

      const session = await service.register({ email: 'ann@example.test', password: PASSWORD });

      expect(session.user).toEqual({ id: 'user-1', email: 'ann@example.test' });
      expect(users[0]?.passwordHash).not.toContain(PASSWORD);
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.tokenHash).toBe(hashSessionToken(session.token));
      expect(sessions[0]?.tokenHash).not.toBe(session.token);
      expect(session.expiresAt.getTime()).toBe(START.getTime() + TTL_DAYS * MS_PER_DAY);
    });

    it('rejects an email that is already registered with EMAIL_TAKEN', async () => {
      const { service, sessions } = setup();
      await service.register({ email: 'ann@example.test', password: PASSWORD });

      const error = await rejection(
        service.register({ email: 'ann@example.test', password: 'another password' }),
      );

      expect(error.code).toBe('EMAIL_TAKEN');
      expect(sessions).toHaveLength(1);
    });

    it('lets only the first account adopt the pre-existing data, and logs it', async () => {
      const { service, adoptedCount, logger } = setup();

      await service.register({ email: 'first@example.test', password: PASSWORD });
      await service.register({ email: 'second@example.test', password: PASSWORD });

      expect(adoptedCount()).toBe(1);
      expect(logger.info).toHaveBeenCalledTimes(1);
    });
  });

  describe('login', () => {
    it('starts a new session for the right credentials', async () => {
      const { service, sessions } = setup();
      await service.register({ email: 'ann@example.test', password: PASSWORD });

      const session = await service.login({ email: 'ann@example.test', password: PASSWORD });

      expect(session.user.email).toBe('ann@example.test');
      expect(sessions).toHaveLength(2);
    });

    it('answers a wrong password and an unknown email with the same INVALID_CREDENTIALS', async () => {
      const { service, sessions } = setup();
      await service.register({ email: 'ann@example.test', password: PASSWORD });

      const wrongPassword = await rejection(
        service.login({ email: 'ann@example.test', password: 'wrong password' }),
      );
      const unknownEmail = await rejection(
        service.login({ email: 'nobody@example.test', password: PASSWORD }),
      );

      expect(wrongPassword.code).toBe('INVALID_CREDENTIALS');
      expect(unknownEmail.code).toBe('INVALID_CREDENTIALS');
      expect(unknownEmail.message).toBe(wrongPassword.message);
      expect(sessions).toHaveLength(1); // only the registration session
    });

    it('rejects a user whose stored hash is unusable instead of throwing', async () => {
      const { service, repository } = setup();
      await repository.createUser({ email: 'broken@example.test', passwordHash: 'not-a-hash' });

      const error = await rejection(
        service.login({ email: 'broken@example.test', password: PASSWORD }),
      );

      expect(error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('loginWithGoogle', () => {
    it('creates a password-less account on first use and starts a session', async () => {
      const { service, users, sessions } = setup();

      const session = await service.loginWithGoogle({ credential: 'ann' });

      expect(session.user).toEqual({ id: 'user-1', email: 'ann@example.test' });
      expect(users[0]).toMatchObject({ passwordHash: null, googleSub: 'google-ann' });
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.tokenHash).toBe(hashSessionToken(session.token));
    });

    it('lets the first account adopt the pre-existing data, and only the first', async () => {
      const { service, identities, adoptedCount } = setup();
      identities.set('bob', { sub: 'google-bob', email: 'bob@example.test', emailVerified: true });

      await service.loginWithGoogle({ credential: 'ann' });
      await service.loginWithGoogle({ credential: 'bob' });

      expect(adoptedCount()).toBe(1);
    });

    it('signs the same person in again without creating a second account', async () => {
      const { service, users, sessions } = setup();
      await service.loginWithGoogle({ credential: 'ann' });

      const again = await service.loginWithGoogle({ credential: 'ann' });

      expect(again.user.id).toBe('user-1');
      expect(users).toHaveLength(1);
      expect(sessions).toHaveLength(2);
    });

    it('finds the account by Google id even after the Google email changed', async () => {
      const { service, identities, users } = setup();
      await service.loginWithGoogle({ credential: 'ann' });
      identities.set('ann', { ...GOOGLE_ANN, email: 'ann.new@example.test' });

      const session = await service.loginWithGoogle({ credential: 'ann' });

      expect(session.user.email).toBe('ann@example.test');
      expect(users).toHaveLength(1);
    });

    it('links an existing password account when Google verified the same email', async () => {
      const { service, users } = setup();
      await service.register({ email: 'ann@example.test', password: PASSWORD });

      const session = await service.loginWithGoogle({ credential: 'ann' });

      expect(session.user.id).toBe('user-1');
      expect(users).toHaveLength(1);
      expect(users[0]?.googleSub).toBe('google-ann');
      // The password still works after linking.
      await expect(
        service.login({ email: 'ann@example.test', password: PASSWORD }),
      ).resolves.toMatchObject({ user: { id: 'user-1' } });
    });

    it('matches the email regardless of letter case or spaces', async () => {
      const { service, identities } = setup();
      await service.register({ email: 'ann@example.test', password: PASSWORD });
      identities.set('ann', { ...GOOGLE_ANN, email: '  Ann@Example.TEST ' });

      const session = await service.loginWithGoogle({ credential: 'ann' });

      expect(session.user.id).toBe('user-1');
    });

    it('refuses an unverified email without linking or creating anything', async () => {
      const { service, identities, users, sessions } = setup();
      await service.register({ email: 'ann@example.test', password: PASSWORD });
      identities.set('ann', { ...GOOGLE_ANN, emailVerified: false });

      const error = await rejection(service.loginWithGoogle({ credential: 'ann' }));

      expect(error.code).toBe('GOOGLE_EMAIL_UNVERIFIED');
      expect(users).toHaveLength(1);
      expect(users[0]?.googleSub).toBeNull();
      expect(sessions).toHaveLength(1); // only the registration session
    });

    it('refuses to take over an account that already belongs to another Google identity', async () => {
      const { service, identities, users } = setup();
      await service.loginWithGoogle({ credential: 'ann' });
      identities.set('imposter', { ...GOOGLE_ANN, sub: 'google-other' });

      const error = await rejection(service.loginWithGoogle({ credential: 'imposter' }));

      expect(error.code).toBe('EMAIL_TAKEN');
      expect(users).toHaveLength(1);
      expect(users[0]?.googleSub).toBe('google-ann');
    });

    it('rejects a verified email that is not a valid address', async () => {
      const { service, identities, users } = setup();
      identities.set('ann', { ...GOOGLE_ANN, email: 'not-an-email' });

      const error = await rejection(service.loginWithGoogle({ credential: 'ann' }));

      expect(error.code).toBe('GOOGLE_TOKEN_INVALID');
      expect(users).toHaveLength(0);
    });

    it('passes on the verifier rejection and starts no session', async () => {
      const { service, sessions } = setup();

      const error = await rejection(service.loginWithGoogle({ credential: 'forged' }));

      expect(error.code).toBe('GOOGLE_TOKEN_INVALID');
      expect(sessions).toHaveLength(0);
    });

    it('answers GOOGLE_NOT_CONFIGURED when no verifier is set up', async () => {
      const fake = createFakeRepository();
      const service = createAuthService({
        repository: fake.repository,
        googleVerifier: null,
        sessionTtlDays: TTL_DAYS,
        now: () => START,
        logger: { info: vi.fn() } as never,
      });

      const error = await rejection(service.loginWithGoogle({ credential: 'ann' }));

      expect(error.code).toBe('GOOGLE_NOT_CONFIGURED');
    });

    it('looks again once when a simultaneous sign-in created the account first', async () => {
      const { service, repository, users } = setup();
      const realCreate = repository.createUser.bind(repository);
      let raced = false;
      // The other request wins the race exactly when this one tries to create the account.
      repository.createUser = async (input) => {
        if (!raced) {
          raced = true;
          await realCreate(input);
        }
        return realCreate(input);
      };

      const session = await service.loginWithGoogle({ credential: 'ann' });

      expect(session.user.id).toBe('user-1');
      expect(users).toHaveLength(1);
    });

    it('signs in the account a simultaneous request created between the two lookups', async () => {
      const { service, repository, users, sessions } = setup();
      await service.loginWithGoogle({ credential: 'ann' });
      // This request already looked up by Google id and found nothing; the account appeared
      // before its lookup by email.
      repository.findUserByGoogleSub = () => Promise.resolve(null);

      const session = await service.loginWithGoogle({ credential: 'ann' });

      expect(session.user.id).toBe('user-1');
      expect(users).toHaveLength(1);
      expect(sessions).toHaveLength(2);
    });

    it('gives up with EMAIL_TAKEN when the account still cannot be created after the retry', async () => {
      const { service, repository } = setup();
      repository.createUser = () => Promise.resolve(null);

      const error = await rejection(service.loginWithGoogle({ credential: 'ann' }));

      expect(error.code).toBe('EMAIL_TAKEN');
    });

    it('never lets a Google-only account sign in with a password', async () => {
      const { service, sessions } = setup();
      await service.loginWithGoogle({ credential: 'ann' });

      const empty = await rejection(service.login({ email: 'ann@example.test', password: '' }));
      const guess = await rejection(
        service.login({ email: 'ann@example.test', password: PASSWORD }),
      );

      expect(empty.code).toBe('INVALID_CREDENTIALS');
      expect(guess.code).toBe('INVALID_CREDENTIALS');
      expect(sessions).toHaveLength(1); // only the Google session
    });

    it('rejects registering a password for an email that a Google account already uses', async () => {
      const { service } = setup();
      await service.loginWithGoogle({ credential: 'ann' });

      const error = await rejection(
        service.register({ email: 'ann@example.test', password: PASSWORD }),
      );

      expect(error.code).toBe('EMAIL_TAKEN');
    });
  });

  describe('authenticate', () => {
    it('returns the user for a live session without touching it', async () => {
      const { service, sessions } = setup();
      const { token } = await service.register({ email: 'ann@example.test', password: PASSWORD });

      const result = await service.authenticate(token);

      expect(result).toEqual({
        user: { id: 'user-1', email: 'ann@example.test' },
        refreshedUntil: null,
      });
      expect(sessions[0]?.lastUsedAt).toEqual(START);
    });

    it('returns null for an unknown token', async () => {
      const { service } = setup();

      expect(await service.authenticate('no-such-token')).toBeNull();
    });

    it('returns null and deletes an expired session', async () => {
      const { service, sessions, clock } = setup();
      const { token } = await service.register({ email: 'ann@example.test', password: PASSWORD });
      clock.current = new Date(START.getTime() + TTL_DAYS * MS_PER_DAY);

      expect(await service.authenticate(token)).toBeNull();
      expect(sessions).toHaveLength(0);
    });

    it('extends a session that has not been used for a day, and reports the new expiry', async () => {
      const { service, sessions, clock } = setup();
      const { token } = await service.register({ email: 'ann@example.test', password: PASSWORD });
      clock.current = new Date(START.getTime() + SESSION_REFRESH_INTERVAL_MS);

      const result = await service.authenticate(token);

      const expected = new Date(clock.current.getTime() + TTL_DAYS * MS_PER_DAY);
      expect(result?.refreshedUntil).toEqual(expected);
      expect(sessions[0]).toMatchObject({ lastUsedAt: clock.current, expiresAt: expected });
    });

    it('does not extend a session used less than a day ago', async () => {
      const { service, clock } = setup();
      const { token } = await service.register({ email: 'ann@example.test', password: PASSWORD });
      clock.current = new Date(START.getTime() + SESSION_REFRESH_INTERVAL_MS - 1);

      expect((await service.authenticate(token))?.refreshedUntil).toBeNull();
    });
  });

  describe('logout', () => {
    it('ends the session, and logging out twice is harmless', async () => {
      const { service, sessions } = setup();
      const { token } = await service.register({ email: 'ann@example.test', password: PASSWORD });

      await service.logout(token);
      await service.logout(token);

      expect(sessions).toHaveLength(0);
      expect(await service.authenticate(token)).toBeNull();
    });

    it('only ends the session behind that token', async () => {
      const { service, sessions } = setup();
      await service.register({ email: 'ann@example.test', password: PASSWORD });
      const second = await service.login({ email: 'ann@example.test', password: PASSWORD });

      await service.logout(second.token);

      expect(sessions).toHaveLength(1);
    });
  });
});
