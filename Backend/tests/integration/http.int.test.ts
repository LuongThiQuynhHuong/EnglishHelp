import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import {
  createTestContext,
  resetDatabase,
  signIn,
  TEST_ALLOWED_ORIGIN,
} from './support/testContext.js';

/** Cross-cutting HTTP behavior every endpoint inherits from createApp(). */
describe('HTTP foundation', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await context.dispose();
  });

  describe('unknown routes', () => {
    it('return the 404 ROUTE_NOT_FOUND error envelope to a signed-in user', async () => {
      const user = await signIn(app);

      const response = await user.agent.get('/api/v1/does-not-exist');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: { code: 'ROUTE_NOT_FOUND', message: 'No route for GET /api/v1/does-not-exist' },
      });
    });

    it('answer 401 UNAUTHENTICATED first when nobody is signed in (auth sits before routing)', async () => {
      const response = await request(app).get('/api/v1/does-not-exist');

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });

    it('return 404 for paths outside the API prefix without a session', async () => {
      const response = await request(app).get('/not-the-api');

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ error: { code: 'ROUTE_NOT_FOUND' } });
    });
  });

  describe('JSON body parsing', () => {
    it('rejects malformed JSON with 400 MALFORMED_JSON', async () => {
      const response = await request(app)
        .post('/api/v1/anything')
        .set('Content-Type', 'application/json')
        .send('{"word": ');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'MALFORMED_JSON' } });
    });

    it('rejects bodies over the 1 MB limit with 413 PAYLOAD_TOO_LARGE', async () => {
      const response = await request(app)
        .post('/api/v1/anything')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ text: 'x'.repeat(1024 * 1024 + 1) }));

      expect(response.status).toBe(413);
      expect(response.body).toMatchObject({ error: { code: 'PAYLOAD_TOO_LARGE' } });
    });
  });

  describe('CORS', () => {
    it('allows the configured WebApp origin', async () => {
      const response = await request(app).get('/api/v1/health').set('Origin', TEST_ALLOWED_ORIGIN);

      expect(response.headers['access-control-allow-origin']).toBe(TEST_ALLOWED_ORIGIN);
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('answers preflight requests for allowed origins', async () => {
      const response = await request(app)
        .options('/api/v1/health')
        .set('Origin', TEST_ALLOWED_ORIGIN)
        .set('Access-Control-Request-Method', 'PATCH');

      expect(response.status).toBe(204);
      expect(response.headers['access-control-allow-methods']).toContain('PATCH');
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('sends no CORS headers to other origins, so browsers block them', async () => {
      const response = await request(app)
        .get('/api/v1/health')
        .set('Origin', 'https://evil.example');

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('security and tracing headers', () => {
    it('sets helmet headers, hides the framework, and adds a request id', async () => {
      const response = await request(app).get('/api/v1/health');

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-powered-by']).toBeUndefined();
      expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });
  });
});
