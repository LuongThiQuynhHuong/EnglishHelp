import { describe, expect, it } from 'vitest';

import { i18n } from '@/i18n/index.ts';

import { ApiError } from './ApiError.ts';
import { getErrorMessage, getFieldErrors, translateValidationIssue } from './errorMessages.ts';

const apiErr = (code: string, details?: Record<string, unknown>) =>
  new ApiError({ kind: 'api', status: 400, code, message: code, ...(details && { details }) });

describe('getErrorMessage', () => {
  it('translates known backend codes', () => {
    expect(getErrorMessage(apiErr('VOCABULARY_NOT_FOUND'))).toBe(
      'This word no longer exists. It may have been deleted.',
    );
  });

  it('explains network failures and unexpected responses', () => {
    expect(getErrorMessage(new ApiError({ kind: 'network', message: 'x' }))).toMatch(
      /Cannot reach/,
    );
    expect(getErrorMessage(new ApiError({ kind: 'invalid-response', message: 'x' }))).toBe(
      'The server sent an unexpected response.',
    );
  });

  it('falls back to a generic message for unknown codes and non-API errors', () => {
    expect(getErrorMessage(apiErr('SOMETHING_NEW'))).toBe(
      'Something went wrong. Please try again.',
    );
    expect(getErrorMessage(new Error('boom'))).toBe('Something went wrong. Please try again.');
  });

  it('follows the current language', async () => {
    await i18n.changeLanguage('vi');

    expect(getErrorMessage(apiErr('DATABASE_UNAVAILABLE'))).toBe(
      'Cơ sở dữ liệu không khả dụng. Hãy kiểm tra PostgreSQL đang chạy.',
    );
  });
});

describe('translateValidationIssue', () => {
  it.each([
    [{ code: 'invalid_type', params: { expected: 'string' } }, 'This field is required.'],
    [{ code: 'too_small', params: { minimum: 1, origin: 'string' } }, 'This field is required.'],
    [
      { code: 'too_small', params: { minimum: 3, origin: 'string' } },
      'Must be at least 3 characters.',
    ],
    [
      { code: 'too_big', params: { maximum: 100, origin: 'string' } },
      'Must be at most 100 characters.',
    ],
    [{ code: 'too_big', params: { maximum: 200, origin: 'number' } }, 'Must be at most 200.'],
    [{ code: 'invalid_format' }, 'This value is not valid.'],
  ])('%j → %s', (issue, expected) => {
    expect(translateValidationIssue(issue)).toBe(expected);
  });
});

describe('getFieldErrors', () => {
  it('maps body issues to translated messages keyed by field', () => {
    const error = apiErr('VALIDATION_FAILED', {
      issues: [
        {
          location: 'body',
          path: 'word',
          code: 'too_big',
          params: { maximum: 100, origin: 'string' },
        },
        { location: 'params', path: 'id', code: 'invalid_format' },
        { location: 'body', path: '', code: 'custom' },
      ],
    });

    expect(getFieldErrors(error)).toEqual({ word: ['Must be at most 100 characters.'] });
  });

  it('returns nothing for non-API errors', () => {
    expect(getFieldErrors(new Error('x'))).toEqual({});
  });
});
