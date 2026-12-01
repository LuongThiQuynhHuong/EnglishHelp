import { describe, expect, it } from 'vitest';

import { AppError } from './AppError.js';
import { toAppError } from './toAppError.js';

describe('AppError', () => {
  it('derives the HTTP status from the code', () => {
    expect(new AppError('VOCABULARY_NOT_FOUND').status).toBe(404);
    expect(new AppError('REVIEW_QUANTITY_EXCEEDS_AVAILABLE').status).toBe(422);
    expect(new AppError('DATABASE_UNAVAILABLE').status).toBe(503);
  });
});

describe('toAppError', () => {
  it('passes AppError through unchanged', () => {
    const error = new AppError('VALIDATION_FAILED', 'bad', { issues: [] });

    expect(toAppError(error)).toBe(error);
  });

  it('maps an oversized JSON body to 413 PAYLOAD_TOO_LARGE', () => {
    const result = toAppError(Object.assign(new Error('too large'), { type: 'entity.too.large' }));

    expect([result.code, result.status]).toEqual(['PAYLOAD_TOO_LARGE', 413]);
  });

  it('maps unparseable JSON to 400 MALFORMED_JSON', () => {
    const result = toAppError(Object.assign(new SyntaxError('x'), { type: 'entity.parse.failed' }));

    expect([result.code, result.status]).toEqual(['MALFORMED_JSON', 400]);
  });

  it('maps database connectivity failures to 503 DATABASE_UNAVAILABLE', () => {
    const prismaError = {
      name: 'PrismaClientKnownRequestError',
      code: 'P1001',
      meta: {},
    };

    expect(toAppError(prismaError).code).toBe('DATABASE_UNAVAILABLE');
  });

  it('hides unknown errors behind a generic 500 but keeps them as cause for logs', () => {
    const original = new Error('SELECT * FROM secret_table failed at /srv/app/x.ts');
    const result = toAppError(original);

    expect([result.code, result.status, result.message]).toEqual([
      'INTERNAL_ERROR',
      500,
      'Internal server error',
    ]);
    expect(result.cause).toBe(original);
  });
});
