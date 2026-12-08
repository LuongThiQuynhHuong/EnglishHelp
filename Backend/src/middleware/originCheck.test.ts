import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

import { AppError } from '../shared/errors/AppError.js';

import { createOriginCheck } from './originCheck.js';

const ALLOWED = 'http://localhost:5173';

function run(method: string, origin: string | undefined) {
  const next = vi.fn();
  const req = { method, headers: origin === undefined ? {} : { origin } } as unknown as Request;
  createOriginCheck([ALLOWED])(req, {} as unknown as Response, next);
  return next;
}

describe('createOriginCheck', () => {
  it('lets a state-changing request from an allowed origin through', () => {
    expect(run('POST', ALLOWED)).toHaveBeenCalledWith();
  });

  it('rejects a state-changing request from another origin with ORIGIN_NOT_ALLOWED', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const error = run(method, 'https://evil.example').mock.calls[0]?.[0] as AppError;

      expect(error).toBeInstanceOf(AppError);
      expect(error.code).toBe('ORIGIN_NOT_ALLOWED');
      expect(error.status).toBe(403);
    }
  });

  it('does not accept a look-alike of an allowed origin', () => {
    const error = run('POST', `${ALLOWED}.evil.example`).mock.calls[0]?.[0] as AppError;

    expect(error.code).toBe('ORIGIN_NOT_ALLOWED');
  });

  it('never checks safe methods', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      expect(run(method, 'https://evil.example')).toHaveBeenCalledWith();
    }
  });

  it('passes requests without an Origin header (not browser-driven)', () => {
    expect(run('POST', undefined)).toHaveBeenCalledWith();
  });
});
