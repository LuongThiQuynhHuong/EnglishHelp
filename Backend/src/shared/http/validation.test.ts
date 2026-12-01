import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { validateRequestParts } from './validation.js';

const schemas = {
  params: z.object({ id: z.uuid() }),
  query: z.object({ page: z.coerce.number().int().min(1).default(1) }),
  body: z.object({ word: z.string().trim().min(1).max(5) }),
};

const validParts = {
  params: { id: '0193b1c2-0000-7000-8000-000000000001' },
  query: {},
  body: { word: '  hi  ', extra: 'stripped' },
};

describe('validateRequestParts', () => {
  it('returns typed, transformed values and strips unknown keys', () => {
    const result = validateRequestParts(schemas, validParts);

    expect(result).toEqual({
      ok: true,
      value: {
        params: { id: '0193b1c2-0000-7000-8000-000000000001' },
        query: { page: 1 },
        body: { word: 'hi' },
      },
    });
  });

  it('validates only the parts that have a schema', () => {
    const result = validateRequestParts({ body: schemas.body }, { ...validParts, params: 'junk' });

    expect(result.ok).toBe(true);
  });

  it('reports every failing part with location, dotted path, code and params', () => {
    const result = validateRequestParts(schemas, {
      params: { id: 'not-a-uuid' },
      query: { page: '0' },
      body: { word: 'toolong' },
    });

    expect(result).toEqual({
      ok: false,
      issues: [
        {
          location: 'params',
          path: 'id',
          code: 'invalid_format',
          params: { format: 'uuid', origin: 'string' },
        },
        {
          location: 'query',
          path: 'page',
          code: 'too_small',
          params: { minimum: 1, inclusive: true, origin: 'number' },
        },
        {
          location: 'body',
          path: 'word',
          code: 'too_big',
          params: { maximum: 5, inclusive: true, origin: 'string' },
        },
      ],
    });
  });

  it('reports a missing required field with its expected type', () => {
    const result = validateRequestParts({ body: schemas.body }, { ...validParts, body: {} });

    expect(result).toEqual({
      ok: false,
      issues: [
        { location: 'body', path: 'word', code: 'invalid_type', params: { expected: 'string' } },
      ],
    });
  });

  it('uses an empty path for a wrong top-level type', () => {
    const result = validateRequestParts({ body: schemas.body }, { ...validParts, body: undefined });

    expect(!result.ok && result.issues[0]?.path).toBe('');
  });
});
