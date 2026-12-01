import { describe, expect, it } from 'vitest';

import { ApiError } from '@/shared/api/ApiError.ts';

import { toHttpError } from './dataProvider.ts';
import { shouldRetryQuery } from './queryRetry.ts';

const network = new ApiError({ kind: 'network', message: 'down' });
const serverError = new ApiError({
  kind: 'api',
  status: 500,
  code: 'INTERNAL_ERROR',
  message: 'x',
});

describe('shouldRetryQuery', () => {
  it('retries a network failure once', () => {
    expect(shouldRetryQuery(0, network)).toBe(true);
    expect(shouldRetryQuery(1, network)).toBe(false);
  });

  it('recognizes network failures wrapped in a Refine HttpError', () => {
    expect(shouldRetryQuery(0, toHttpError(network))).toBe(true);
  });

  it('never retries API errors or unknown errors automatically', () => {
    expect(shouldRetryQuery(0, serverError)).toBe(false);
    expect(shouldRetryQuery(0, toHttpError(serverError))).toBe(false);
    expect(shouldRetryQuery(0, new Error('x'))).toBe(false);
  });
});
