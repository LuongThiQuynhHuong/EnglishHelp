import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signIn, type TestUser } from './support/testContext.js';

describe('/api/v1/settings', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  let user: TestUser;

  beforeEach(async () => {
    await resetDatabase(prisma);
    user = await signIn(app);
  });

  afterAll(async () => {
    await context.dispose();
  });

  it('returns the defaults to a fresh account and stores its own row', async () => {
    const response = await user.agent.get('/api/v1/settings').expect(200);

    expect(response.body).toEqual({
      data: { language: 'en', reviewGroupSize: 30, updatedAt: expect.any(String) as string },
    });
    expect(await prisma.appSettings.findMany({ where: { userId: user.id } })).toHaveLength(1);
  });

  it('requires a session', async () => {
    const response = await request(app).get('/api/v1/settings');

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
  });

  it('updates only the given field and persists it', async () => {
    const patched = await user.agent.patch('/api/v1/settings').send({ language: 'vi' }).expect(200);
    const reread = await user.agent.get('/api/v1/settings').expect(200);

    expect((patched.body as { data: unknown }).data).toMatchObject({
      language: 'vi',
      reviewGroupSize: 30,
    });
    expect(reread.body).toEqual(patched.body);
  });

  it('changes how review groups are computed immediately', async () => {
    await prisma.vocabulary.createMany({
      data: Array.from({ length: 12 }, (_, i) => ({
        userId: user.id,
        word: `w${String(i)}`,
        vietnameseMeaning: 'v',
        englishMeaning: 'e',
      })),
    });

    await user.agent.patch('/api/v1/settings').send({ reviewGroupSize: 5 }).expect(200);
    const options = await user.agent.get('/api/v1/review/options').expect(200);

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
    await user.agent.get('/api/v1/settings').expect(200); // creates the row with defaults
    const response = await user.agent.patch('/api/v1/settings').send(body);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      error: { code: 'VALIDATION_FAILED', details: { issues: [{ location: 'body', path }] } },
    });
    expect(
      await prisma.appSettings.findUniqueOrThrow({ where: { userId: user.id } }),
    ).toMatchObject({
      language: 'en',
      reviewGroupSize: 30,
    });
  });

  it('rejects an empty update', async () => {
    await user.agent.patch('/api/v1/settings').send({}).expect(400);
  });

  it('recreates the settings row of the user with defaults if it was deleted', async () => {
    await user.agent.get('/api/v1/settings').expect(200);
    await prisma.appSettings.delete({ where: { userId: user.id } });

    const response = await user.agent.get('/api/v1/settings').expect(200);

    expect(response.body).toMatchObject({ data: { language: 'en', reviewGroupSize: 30 } });
    expect(await prisma.appSettings.count({ where: { userId: user.id } })).toBe(1);
  });
});
