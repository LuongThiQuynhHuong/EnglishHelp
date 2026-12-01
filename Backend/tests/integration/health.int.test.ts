import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import { createTestContext } from './support/testContext.js';

describe('GET /api/v1/health', () => {
  const context = createTestContext();

  afterAll(async () => {
    await context.prisma.$disconnect();
  });

  it('returns 200 with database up', async () => {
    const response = await request(context.app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: { status: 'ok', database: 'up', time: expect.any(String) as unknown },
    });
    const { time } = (response.body as { data: { time: string } }).data;
    expect(new Date(time).toISOString()).toBe(time);
  });

  it('returns 503 DATABASE_UNAVAILABLE when PostgreSQL cannot be reached', async () => {
    // Port 1 refuses connections immediately: a stand-in for "PostgreSQL is stopped".
    const unreachable = createTestContext(
      'postgresql://englishhelper:englishhelper@127.0.0.1:1/unreachable_test',
    );
    try {
      const response = await request(unreachable.app).get('/api/v1/health');

      expect(response.status).toBe(503);
      expect(response.body).toMatchObject({
        error: {
          code: 'DATABASE_UNAVAILABLE',
          details: { status: 'unavailable', database: 'down' },
        },
      });
    } finally {
      await unreachable.prisma.$disconnect();
    }
  });
});
