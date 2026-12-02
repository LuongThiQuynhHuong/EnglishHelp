import { describe, expect, it } from 'vitest';

import { isDatabaseUnavailableError, isUniqueViolationError } from './databaseErrors.js';

/** Shapes captured from Prisma 7.10.1 + @prisma/adapter-pg (see databaseErrors.ts). */
function prismaError(code: string, kind?: string) {
  return {
    name: 'PrismaClientKnownRequestError',
    code,
    meta:
      kind === undefined
        ? {}
        : { driverAdapterError: { name: 'DriverAdapterError', cause: { kind } } },
  };
}

describe('isDatabaseUnavailableError', () => {
  it.each([
    ['raw query, server unreachable', prismaError('P2010', 'DatabaseNotReachable')],
    ['model query, server unreachable', prismaError('P1001', 'DatabaseNotReachable')],
    ['raw query, database missing', prismaError('P2010', 'DatabaseDoesNotExist')],
    ['model query, database missing', prismaError('P1003', 'DatabaseDoesNotExist')],
    ['authentication failed', prismaError('P2010', 'AuthenticationFailed')],
    ['P1xxx code without adapter meta', prismaError('P1002')],
    ['client initialization error', { name: 'PrismaClientInitializationError' }],
  ])('detects %s', (_name, error) => {
    expect(isDatabaseUnavailableError(error)).toBe(true);
  });

  it.each([
    ['unique constraint violation', prismaError('P2002')],
    ['record not found', prismaError('P2025')],
    ['query error with other adapter kind', prismaError('P2010', 'UniqueConstraintViolation')],
    ['plain Error', new Error('boom')],
    ['non-object', 'oops'],
    ['null', null],
  ])('ignores %s', (_name, error) => {
    expect(isDatabaseUnavailableError(error)).toBe(false);
  });
});

describe('isUniqueViolationError', () => {
  it.each([
    ['model query P2002', prismaError('P2002')],
    ['raw query with adapter kind', prismaError('P2010', 'UniqueConstraintViolation')],
  ])('detects %s', (_name, error) => {
    expect(isUniqueViolationError(error)).toBe(true);
  });

  it.each([
    ['record not found', prismaError('P2025')],
    ['database unreachable', prismaError('P1001', 'DatabaseNotReachable')],
    ['plain Error', new Error('boom')],
    ['null', null],
  ])('ignores %s', (_name, error) => {
    expect(isUniqueViolationError(error)).toBe(false);
  });
});
