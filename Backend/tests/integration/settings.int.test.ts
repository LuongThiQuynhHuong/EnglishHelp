import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase } from './support/testContext.js';

describe('/api/v1/settings', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await context.dispose();
  });

  it('returns the defaults on a fresh database', async () => {
    const response = await request(app).get('/api/v1/settings').expect(200);

    expect(response.body).toEqual({
      data: { language: 'en', reviewGroupSize: 30, updatedAt: expect.any(String) as string },
    });
  });

  it('updates only the given field and persists it', async () => {
    const patched = await request(app)
      .patch('/api/v1/settings')
      .send({ language: 'vi' })
      .expect(200);
    const reread = await request(app).get('/api/v1/settings').expect(200);

    expect((patched.body as { data: unknown }).data).toMatchObject({
      language: 'vi',
      reviewGroupSize: 30,
    });
    expect(reread.body).toEqual(patched.body);
  });

  it('changes how review groups are computed immediately', async () => {
    await prisma.vocabulary.createMany({
      data: Array.from({ length: 12 }, (_, i) => ({
        word: `w${String(i)}`,
        vietnameseMeaning: 'v',
        englishMeaning: 'e',
      })),
    });

    await request(app).patch('/api/v1/settings').send({ reviewGroupSize: 5 }).expect(200);
    const options = await request(app).get('/api/v1/review/options').expect(200);

    expect(
      (options.body as { data: { groups: { size: number }[] } }).data.groups.map((g) => g.size),
    ).toEqual([5, 5, 2]);
  });

  it.each([
    ['an unsupported language', { language: 'fr' }, 'language'],
    ['a group size below 5', { reviewGroupSize: 4 }, 'reviewGroupSize'],
    ['a group size above 200', { reviewGroupSize: 201 }, 'reviewGroupSize'],
    ['a fractional group size', { reviewGroupSize: 10.5 }, 'reviewGroupSize'],
  ])('rejects %s with 400 and changes nothing', async (_name, body, path) => {
    const response = await request(app).patch('/api/v1/settings').send(body);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      error: { code: 'VALIDATION_FAILED', details: { issues: [{ location: 'body', path }] } },
    });
    expect(await prisma.appSettings.findUniqueOrThrow({ where: { id: 1 } })).toMatchObject({
      language: 'en',
      reviewGroupSize: 30,
    });
  });

  it('rejects an empty update', async () => {
    await request(app).patch('/api/v1/settings').send({}).expect(400);
  });

  it('recreates the settings row with defaults if it was deleted', async () => {
    await prisma.appSettings.deleteMany();

    const response = await request(app).get('/api/v1/settings').expect(200);

    expect(response.body).toMatchObject({ data: { language: 'en', reviewGroupSize: 30 } });
  });
});
