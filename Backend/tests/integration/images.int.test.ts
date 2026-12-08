import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { TEST_IMAGE_BYTES } from '../fixtures/testImages.js';

import {
  createTestContext,
  resetDatabase,
  signIn,
  TEST_ALLOWED_ORIGIN,
  TEST_IMAGE_MAX_BYTES,
  type TestUser,
} from './support/testContext.js';

interface VocabularyBody {
  id: string;
  image: string | null;
}

const UNKNOWN_ID = '0193b1c2-0000-7000-8000-00000000abcd';

describe('vocabulary images', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  let user: TestUser;

  beforeEach(async () => {
    await resetDatabase(prisma);
    context.clearImages();
    user = await signIn(app);
  });

  afterAll(async () => {
    await context.dispose();
  });

  async function createWord(): Promise<string> {
    const response = await user.agent
      .post('/api/v1/vocabularies')
      .send({
        word: 'apple',
        vietnameseMeaning: 'quả táo',
        englishMeaning: 'a fruit',
        wordClass: 'noun',
      })
      .expect(201);
    return (response.body as { data: VocabularyBody }).data.id;
  }

  function upload(id: string, bytes: Buffer, filename: string, contentType: string) {
    return user.agent
      .put(`/api/v1/vocabularies/${id}/image`)
      .attach('image', bytes, { filename, contentType });
  }

  const keyOf = (url: string | null) => url?.split('/').pop() ?? '';

  it('uploads an image: stores one file and returns an absolute image URL', async () => {
    const id = await createWord();

    const response = await upload(id, TEST_IMAGE_BYTES.png, 'apple.png', 'image/png').expect(200);
    const { image } = (response.body as { data: VocabularyBody }).data;

    expect(image).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/api\/v1\/images\/[0-9a-f-]{36}\.png$/);
    expect(context.storedImages()).toEqual([keyOf(image)]);
  });

  it('serves the image with its type, long caching and a cross-origin resource policy', async () => {
    const id = await createWord();
    const uploaded = await upload(id, TEST_IMAGE_BYTES.jpg, 'a.jpg', 'image/jpeg');
    const key = keyOf((uploaded.body as { data: VocabularyBody }).data.image);

    const response = await user.agent
      .get(`/api/v1/images/${key}`)
      .set('Origin', TEST_ALLOWED_ORIGIN)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          done(null, Buffer.concat(chunks));
        });
      })
      .expect(200);

    expect(response.headers['content-type']).toBe('image/jpeg');
    expect(response.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect(response.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(response.body).toEqual(TEST_IMAGE_BYTES.jpg);
  });

  it('replacing an image deletes the previous file', async () => {
    const id = await createWord();
    await upload(id, TEST_IMAGE_BYTES.png, 'a.png', 'image/png').expect(200);

    const second = await upload(id, TEST_IMAGE_BYTES.gif, 'b.gif', 'image/gif').expect(200);

    expect(context.storedImages()).toEqual([
      keyOf((second.body as { data: VocabularyBody }).data.image),
    ]);
  });

  it('removing the image clears it and deletes the file', async () => {
    const id = await createWord();
    await upload(id, TEST_IMAGE_BYTES.png, 'a.png', 'image/png').expect(200);

    const response = await user.agent.delete(`/api/v1/vocabularies/${id}/image`).expect(200);

    expect((response.body as { data: VocabularyBody }).data.image).toBeNull();
    expect(context.storedImages()).toEqual([]);
  });

  it('removing a non-existent image answers 404 IMAGE_NOT_FOUND', async () => {
    const id = await createWord();

    const response = await user.agent.delete(`/api/v1/vocabularies/${id}/image`);

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: { code: 'IMAGE_NOT_FOUND' } });
  });

  it('deleting the word deletes its image file', async () => {
    const id = await createWord();
    await upload(id, TEST_IMAGE_BYTES.webp, 'a.webp', 'image/webp').expect(200);

    await user.agent.delete(`/api/v1/vocabularies/${id}`).expect(204);

    expect(context.storedImages()).toEqual([]);
  });

  describe('rejections (nothing is written to disk)', () => {
    it.each([
      ['a text file renamed to .png', Buffer.from('hello'), 'a.png', 'image/png'],
      ['JPEG bytes sent as PNG', TEST_IMAGE_BYTES.jpg, 'a.png', 'image/png'],
      ['an SVG', Buffer.from('<svg/>'), 'a.svg', 'image/svg+xml'],
    ])('%s → 415 IMAGE_INVALID_TYPE', async (_name, bytes, filename, contentType) => {
      const id = await createWord();

      const response = await upload(id, bytes, filename, contentType);

      expect(response.status).toBe(415);
      expect(response.body).toMatchObject({ error: { code: 'IMAGE_INVALID_TYPE' } });
      expect(context.storedImages()).toEqual([]);
    });

    it('a file over the limit → 413 IMAGE_TOO_LARGE', async () => {
      const id = await createWord();
      const big = Buffer.concat([TEST_IMAGE_BYTES.png, Buffer.alloc(TEST_IMAGE_MAX_BYTES)]);

      const response = await upload(id, big, 'big.png', 'image/png');

      expect(response.status).toBe(413);
      expect(response.body).toMatchObject({
        error: { code: 'IMAGE_TOO_LARGE', details: { maxBytes: TEST_IMAGE_MAX_BYTES } },
      });
      expect(context.storedImages()).toEqual([]);
    });

    it('no file → 400 VALIDATION_FAILED on the "image" field', async () => {
      const id = await createWord();

      const response = await user.agent.put(`/api/v1/vocabularies/${id}/image`).send({});

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        error: { code: 'VALIDATION_FAILED', details: { issues: [{ path: 'image' }] } },
      });
    });

    it('wrong field name → 400 VALIDATION_FAILED', async () => {
      const id = await createWord();

      const response = await user.agent
        .put(`/api/v1/vocabularies/${id}/image`)
        .attach('photo', TEST_IMAGE_BYTES.png, { filename: 'a.png', contentType: 'image/png' });

      expect(response.status).toBe(400);
    });

    it('unknown word → 404 and the uploaded file is not left behind', async () => {
      const response = await upload(UNKNOWN_ID, TEST_IMAGE_BYTES.png, 'a.png', 'image/png');

      expect(response.status).toBe(404);
      expect(context.storedImages()).toEqual([]);
    });
  });

  describe('GET /images/:key', () => {
    it.each([
      ['an unknown key', '0193b1c2-0000-7000-8000-000000000001.png'],
      ['a path-traversal attempt', '..%2F..%2F.env'],
      ['a malformed key', 'cat.png'],
    ])('answers 404 for %s', async (_name, key) => {
      const response = await user.agent.get(`/api/v1/images/${key}`);

      expect(response.status).toBe(404);
    });

    it('requires a session', async () => {
      const id = await createWord();
      const uploaded = await upload(id, TEST_IMAGE_BYTES.png, 'a.png', 'image/png').expect(200);
      const key = keyOf((uploaded.body as { data: VocabularyBody }).data.image);

      const response = await request(app).get(`/api/v1/images/${key}`);

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });

    it("answers 404 IMAGE_NOT_FOUND for another account's image", async () => {
      const id = await createWord();
      const uploaded = await upload(id, TEST_IMAGE_BYTES.png, 'a.png', 'image/png').expect(200);
      const key = keyOf((uploaded.body as { data: VocabularyBody }).data.image);
      const other = await signIn(app, 'bob@example.test');

      const response = await other.agent.get(`/api/v1/images/${key}`);

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ error: { code: 'IMAGE_NOT_FOUND' } });
    });
  });
});
