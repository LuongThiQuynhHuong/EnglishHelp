import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import {
  createTestContext,
  googleCredential,
  resetDatabase,
  signIn,
  TEST_ALLOWED_ORIGIN,
  TEST_GOOGLE_FORGED_CREDENTIAL,
  TEST_PASSWORD,
  TEST_SESSION_COOKIE_NAME,
  TEST_SESSION_TTL_DAYS,
} from './support/testContext.js';

const SECONDS_PER_DAY = 24 * 60 * 60;

describe('/api/v1/auth', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await context.dispose();
  });

  const sessionCookie = (response: request.Response): string => {
    const header = response.headers['set-cookie'] as string[] | string | undefined;
    const cookies = typeof header === 'string' ? [header] : (header ?? []);
    const found = cookies.find((cookie) => cookie.startsWith(`${TEST_SESSION_COOKIE_NAME}=`));
    expect(found).toBeDefined();
    return found ?? '';
  };

  describe('register', () => {
    it('creates the account, signs in with an HttpOnly cookie and never returns the password', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: ' Ann@Example.test ', password: TEST_PASSWORD })
        .expect(201);

      expect(response.body).toEqual({
        data: { id: expect.any(String) as string, email: 'ann@example.test' },
      });
      expect(JSON.stringify(response.body)).not.toContain(TEST_PASSWORD);

      const cookie = sessionCookie(response);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Path=/api/v1');
      expect(cookie).toContain(`Max-Age=${String(TEST_SESSION_TTL_DAYS * SECONDS_PER_DAY)}`);
      expect(cookie).not.toContain('Secure');
    });

    it('stores a password hash and a hashed session token, never the raw values', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'ann@example.test', password: TEST_PASSWORD })
        .expect(201);
      const rawToken = /eh_test_session=([^;]+)/.exec(sessionCookie(response))?.[1] ?? '';

      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'ann@example.test' } });
      const sessions = await prisma.session.findMany();

      expect(user.passwordHash?.startsWith('scrypt$')).toBe(true);
      expect(user.passwordHash).not.toContain(TEST_PASSWORD);
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(sessions[0]?.tokenHash).not.toBe(decodeURIComponent(rawToken));
    });

    it('rejects a second account with the same email, in any letter case, with 409 EMAIL_TAKEN', async () => {
      await signIn(app, 'ann@example.test');

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({ email: 'ANN@example.test', password: TEST_PASSWORD })
        .expect(409);

      expect((response.body as { error: { code: string } }).error.code).toBe('EMAIL_TAKEN');
      expect(await prisma.user.count()).toBe(1);
    });

    it.each([
      ['an invalid email', { email: 'not-an-email', password: TEST_PASSWORD }, 'email'],
      ['a password shorter than 8', { email: 'a@b.test', password: 'short' }, 'password'],
      ['no body fields', {}, 'email'],
    ])('rejects %s with 400 VALIDATION_FAILED and creates nothing', async (_label, body, path) => {
      const response = await request(app).post('/api/v1/auth/register').send(body).expect(400);

      const { error } = response.body as {
        error: { code: string; details: { issues: { path: string }[] } };
      };
      expect(error.code).toBe('VALIDATION_FAILED');
      expect(error.details.issues.map((issue) => issue.path)).toContain(path);
      expect(await prisma.user.count()).toBe(0);
    });
  });

  describe('legacy data adoption', () => {
    it('gives rows that existed before accounts to the first account only', async () => {
      const legacyWord = await prisma.vocabulary.create({
        data: { word: 'bank', vietnameseMeaning: 'ngân hàng', englishMeaning: 'a place for money' },
      });
      await prisma.appSettings.create({ data: { language: 'vi', reviewGroupSize: 10 } });
      await prisma.reviewSubmission.create({
        data: {
          id: '0193b1c2-0000-7000-8000-000000000001',
          totalQuestions: 0,
          correctCount: 0,
          incorrectCount: 0,
          skippedCount: 0,
          result: {},
        },
      });

      const first = await signIn(app, 'first@example.test');
      const second = await signIn(app, 'second@example.test');

      const firstWords = await first.agent.get('/api/v1/vocabularies').expect(200);
      const firstSettings = await first.agent.get('/api/v1/settings').expect(200);
      const secondWords = await second.agent.get('/api/v1/vocabularies').expect(200);
      const secondSettings = await second.agent.get('/api/v1/settings').expect(200);

      expect((firstWords.body as { data: { id: string }[] }).data.map((word) => word.id)).toEqual([
        legacyWord.id,
      ]);
      expect((firstSettings.body as { data: unknown }).data).toMatchObject({
        language: 'vi',
        reviewGroupSize: 10,
      });
      expect((secondWords.body as { data: unknown[] }).data).toEqual([]);
      expect((secondSettings.body as { data: unknown }).data).toMatchObject({
        language: 'en',
        reviewGroupSize: 30,
      });
      expect(await prisma.reviewSubmission.count({ where: { userId: first.id } })).toBe(1);
      expect(await prisma.reviewSubmission.count({ where: { userId: null } })).toBe(0);
    });

    it('leaves unowned rows invisible and unowned when they appear after the first account exists', async () => {
      const first = await signIn(app, 'first@example.test');
      await prisma.vocabulary.create({
        data: { word: 'late', vietnameseMeaning: 'muộn', englishMeaning: 'after the time' },
      });
      await signIn(app, 'second@example.test');

      const words = await first.agent.get('/api/v1/vocabularies').expect(200);

      expect((words.body as { data: unknown[] }).data).toEqual([]);
      expect(await prisma.vocabulary.count({ where: { userId: null } })).toBe(1);
    });
  });

  describe('login', () => {
    it('signs in with the right password and the cookie unlocks protected routes', async () => {
      await signIn(app, 'ann@example.test');
      const agent = request.agent(app);

      await agent.get('/api/v1/vocabularies').expect(401);
      const login = await agent
        .post('/api/v1/auth/login')
        .send({ email: 'ANN@example.test', password: TEST_PASSWORD })
        .expect(200);
      await agent.get('/api/v1/vocabularies').expect(200);

      expect((login.body as { data: { email: string } }).data.email).toBe('ann@example.test');
      expect(sessionCookie(login)).toContain('HttpOnly');
    });

    it('answers a wrong password and an unknown email identically with 401 INVALID_CREDENTIALS', async () => {
      await signIn(app, 'ann@example.test');

      const wrongPassword = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'ann@example.test', password: 'wrong password' })
        .expect(401);
      const unknownEmail = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@example.test', password: TEST_PASSWORD })
        .expect(401);

      expect(wrongPassword.body).toEqual(unknownEmail.body);
      expect((wrongPassword.body as { error: { code: string } }).error.code).toBe(
        'INVALID_CREDENTIALS',
      );
      expect(wrongPassword.headers['set-cookie']).toBeUndefined();
    });
  });

  describe('google', () => {
    const post = (credential: unknown) =>
      request(app).post('/api/v1/auth/google').send({ credential });
    const errorCode = (response: request.Response): string =>
      (response.body as { error: { code: string } }).error.code;

    it('creates a password-less account on first use and signs in with the session cookie', async () => {
      const response = await post(googleCredential()).expect(200);

      expect(response.body).toEqual({
        data: { id: expect.any(String) as string, email: 'ann@example.test' },
      });
      const cookie = sessionCookie(response);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');

      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'ann@example.test' } });
      expect(user.passwordHash).toBeNull();
      expect(user.googleSub).toBe('google-sub-ann');
      expect(JSON.stringify(response.body)).not.toContain('google-sub-ann');
    });

    it('keeps the user signed in: the cookie opens /me and the data routes', async () => {
      const agent = request.agent(app);
      await agent.post('/api/v1/auth/google').send({ credential: googleCredential() }).expect(200);

      const me = await agent.get('/api/v1/auth/me').expect(200);
      await agent.get('/api/v1/vocabularies').expect(200);

      expect((me.body as { data: { email: string } }).data.email).toBe('ann@example.test');
    });

    it('signs the same Google account in again without a second account', async () => {
      const first = await post(googleCredential()).expect(200);
      const second = await post(googleCredential()).expect(200);

      expect((second.body as { data: { id: string } }).data.id).toBe(
        (first.body as { data: { id: string } }).data.id,
      );
      expect(await prisma.user.count()).toBe(1);
      expect(await prisma.session.count()).toBe(2);
    });

    it('links an existing password account with the same verified email and keeps its data', async () => {
      const ann = await signIn(app, 'ann@example.test');
      await prisma.vocabulary.create({
        data: {
          userId: ann.id,
          word: 'bank',
          vietnameseMeaning: 'ngân hàng',
          englishMeaning: 'a place for money',
        },
      });

      const response = await post(googleCredential()).expect(200);

      expect((response.body as { data: { id: string } }).data.id).toBe(ann.id);
      expect(await prisma.user.count()).toBe(1);
      const user = await prisma.user.findUniqueOrThrow({ where: { id: ann.id } });
      expect(user.googleSub).toBe('google-sub-ann');
      expect(user.passwordHash).not.toBeNull();
      // Both ways in still work, and the Google session sees the same words.
      await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'ann@example.test', password: TEST_PASSWORD })
        .expect(200);
      const agent = request.agent(app);
      await agent.post('/api/v1/auth/google').send({ credential: googleCredential() });
      const list = await agent.get('/api/v1/vocabularies').expect(200);
      expect(JSON.stringify(list.body)).toContain('bank');
    });

    it('does not link or create anything for an unverified email (403 GOOGLE_EMAIL_UNVERIFIED)', async () => {
      await signIn(app, 'ann@example.test');

      const response = await post(googleCredential({ emailVerified: false })).expect(403);

      expect(errorCode(response)).toBe('GOOGLE_EMAIL_UNVERIFIED');
      expect(response.headers['set-cookie']).toBeUndefined();
      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'ann@example.test' } });
      expect(user.googleSub).toBeNull();
      expect(await prisma.user.count()).toBe(1);
    });

    it('does not take over an account that belongs to a different Google identity (409)', async () => {
      await post(googleCredential()).expect(200);

      const response = await post(googleCredential({ sub: 'google-sub-other' })).expect(409);

      expect(errorCode(response)).toBe('EMAIL_TAKEN');
      expect(await prisma.user.count()).toBe(1);
    });

    it('answers a token that fails verification with 401 GOOGLE_TOKEN_INVALID and no cookie', async () => {
      const response = await post(TEST_GOOGLE_FORGED_CREDENTIAL).expect(401);

      expect(errorCode(response)).toBe('GOOGLE_TOKEN_INVALID');
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(await prisma.user.count()).toBe(0);
    });

    it('cannot be used as a password login for a Google-only account', async () => {
      await post(googleCredential()).expect(200);

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'ann@example.test', password: TEST_PASSWORD })
        .expect(401);

      expect(errorCode(response)).toBe('INVALID_CREDENTIALS');
    });

    it('lets only the first account adopt the data that existed before accounts', async () => {
      await prisma.vocabulary.create({
        data: { word: 'old', vietnameseMeaning: 'cũ', englishMeaning: 'not new' },
      });

      const first = await post(googleCredential()).expect(200);

      const word = await prisma.vocabulary.findFirstOrThrow();
      expect(word.userId).toBe((first.body as { data: { id: string } }).data.id);
    });

    it('treats two simultaneous first sign-ins of the same person as one account', async () => {
      const responses = await Promise.all([
        post(googleCredential()),
        post(googleCredential()),
        post(googleCredential()),
      ]);

      expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
      expect(await prisma.user.count()).toBe(1);
    });

    it.each([
      ['no body', undefined],
      ['an empty credential', ''],
      ['a credential that is not a string', 42],
      ['a credential over the length limit', 'x'.repeat(4097)],
    ])('rejects %s with 400 VALIDATION_FAILED', async (_label, credential) => {
      const response = await post(credential).expect(400);

      expect(errorCode(response)).toBe('VALIDATION_FAILED');
      expect(await prisma.user.count()).toBe(0);
    });

    it('is blocked from a foreign origin like every other POST (403 ORIGIN_NOT_ALLOWED)', async () => {
      const response = await request(app)
        .post('/api/v1/auth/google')
        .set('Origin', 'https://evil.example')
        .send({ credential: googleCredential() })
        .expect(403);

      expect(errorCode(response)).toBe('ORIGIN_NOT_ALLOWED');
      expect(await prisma.user.count()).toBe(0);
    });

    it('answers 503 GOOGLE_NOT_CONFIGURED when GOOGLE_CLIENT_ID is not set', async () => {
      const disabled = createTestContext(undefined, { googleEnabled: false });
      try {
        const response = await request(disabled.app)
          .post('/api/v1/auth/google')
          .send({ credential: googleCredential() })
          .expect(503);

        expect(errorCode(response)).toBe('GOOGLE_NOT_CONFIGURED');
        expect(await prisma.user.count()).toBe(0);
      } finally {
        await disabled.dispose();
      }
    });
  });

  describe('me and logout', () => {
    it('returns the signed-in user, and 401 without a session', async () => {
      const ann = await signIn(app, 'ann@example.test');

      const me = await ann.agent.get('/api/v1/auth/me').expect(200);
      const anonymous = await request(app).get('/api/v1/auth/me').expect(401);

      expect(me.body).toEqual({ data: { id: ann.id, email: 'ann@example.test' } });
      expect((anonymous.body as { error: { code: string } }).error.code).toBe('UNAUTHENTICATED');
    });

    it('logout ends the session on the server, so the old cookie stops working', async () => {
      const ann = await signIn(app, 'ann@example.test');
      const stolenCookie = `${TEST_SESSION_COOKIE_NAME}=${
        /eh_test_session=([^;]+)/.exec(
          (
            await request(app)
              .post('/api/v1/auth/login')
              .send({ email: 'ann@example.test', password: TEST_PASSWORD })
          ).headers['set-cookie']?.[0] ?? '',
        )?.[1] ?? ''
      }`;
      await request(app).get('/api/v1/auth/me').set('Cookie', stolenCookie).expect(200);

      const logout = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', stolenCookie)
        .expect(204);

      expect(sessionCookie(logout)).toContain('Max-Age=0');
      await request(app).get('/api/v1/auth/me').set('Cookie', stolenCookie).expect(401);
      // The other session of the same user is unaffected.
      await ann.agent.get('/api/v1/auth/me').expect(200);
    });

    it('logout without a session is still 204', async () => {
      await request(app).post('/api/v1/auth/logout').expect(204);
    });
  });

  describe('sessions', () => {
    it('rejects an expired session with 401, clears the cookie and deletes the row', async () => {
      const ann = await signIn(app, 'ann@example.test');
      await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

      const response = await ann.agent.get('/api/v1/vocabularies').expect(401);

      expect((response.body as { error: { code: string } }).error.code).toBe('UNAUTHENTICATED');
      expect(sessionCookie(response)).toContain('Max-Age=0');
      expect(await prisma.session.count()).toBe(0);
    });

    it('extends a session that has been idle for a day and refreshes the cookie', async () => {
      const ann = await signIn(app, 'ann@example.test');
      const idleSince = new Date(Date.now() - 2 * SECONDS_PER_DAY * 1000);
      await prisma.session.updateMany({ data: { lastUsedAt: idleSince } });

      const response = await ann.agent.get('/api/v1/auth/me').expect(200);

      expect(sessionCookie(response)).toContain(
        `Max-Age=${String(TEST_SESSION_TTL_DAYS * SECONDS_PER_DAY)}`,
      );
      const session = await prisma.session.findFirstOrThrow();
      expect(session.lastUsedAt.getTime()).toBeGreaterThan(idleSince.getTime());
    });

    it('rejects a garbage cookie with 401', async () => {
      await request(app)
        .get('/api/v1/vocabularies')
        .set('Cookie', `${TEST_SESSION_COOKIE_NAME}=garbage`)
        .expect(401);
    });

    it('deleting the account removes its sessions', async () => {
      const ann = await signIn(app, 'ann@example.test');

      await prisma.user.delete({ where: { id: ann.id } });

      expect(await prisma.session.count()).toBe(0);
      await ann.agent.get('/api/v1/auth/me').expect(401);
    });
  });

  describe('public and protected routes', () => {
    it('keeps /health public and protects every data route', async () => {
      await request(app).get('/api/v1/health').expect(200);

      for (const [method, path] of [
        ['get', '/api/v1/vocabularies'],
        ['post', '/api/v1/vocabularies'],
        ['get', '/api/v1/vocabularies/0193b1c2-0000-7000-8000-000000000001'],
        ['get', '/api/v1/images/0193b1c2-0000-7000-8000-000000000001.png'],
        ['get', '/api/v1/settings'],
        ['patch', '/api/v1/settings'],
        ['get', '/api/v1/review/options'],
        ['post', '/api/v1/review/selections'],
        ['post', '/api/v1/review/submissions'],
        ['get', '/api/v1/statistics/overview'],
        ['get', '/api/v1/backup/export'],
        ['post', '/api/v1/backup/import'],
      ] as const) {
        const response = await request(app)[method](path).expect(401);
        expect((response.body as { error: { code: string } }).error.code).toBe('UNAUTHENTICATED');
      }
    });
  });

  describe('CORS and CSRF', () => {
    it('allows credentials for the WebApp origin', async () => {
      const response = await request(app)
        .options('/api/v1/auth/login')
        .set('Origin', TEST_ALLOWED_ORIGIN)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe(TEST_ALLOWED_ORIGIN);
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('rejects a state-changing request from a foreign origin with 403 ORIGIN_NOT_ALLOWED, even with a valid session', async () => {
      const ann = await signIn(app, 'ann@example.test');

      const forged = await ann.agent
        .post('/api/v1/vocabularies')
        .set('Origin', 'https://evil.example')
        .send({ word: 'x', vietnameseMeaning: 'y', englishMeaning: 'z', wordClass: 'noun' })
        .expect(403);
      const login = await request(app)
        .post('/api/v1/auth/login')
        .set('Origin', 'https://evil.example')
        .send({ email: 'ann@example.test', password: TEST_PASSWORD })
        .expect(403);

      expect((forged.body as { error: { code: string } }).error.code).toBe('ORIGIN_NOT_ALLOWED');
      expect((login.body as { error: { code: string } }).error.code).toBe('ORIGIN_NOT_ALLOWED');
      expect(await prisma.vocabulary.count()).toBe(0);
    });

    it('lets the same request through from the allowed origin', async () => {
      const ann = await signIn(app, 'ann@example.test');

      await ann.agent
        .post('/api/v1/vocabularies')
        .set('Origin', TEST_ALLOWED_ORIGIN)
        .send({ word: 'x', vietnameseMeaning: 'y', englishMeaning: 'z', wordClass: 'noun' })
        .expect(201);
    });
  });
});
