import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';

import { AppError } from '../errors/AppError.js';

/** The request parts a route may validate. */
export type RequestPart = 'params' | 'query' | 'body';
export type RequestSchemas = Partial<Record<RequestPart, z.ZodType>>;

/** Typed result: only the parts that have a schema, as that schema's OUTPUT type. */
export type ValidatedInput<S extends RequestSchemas> = {
  [K in keyof S]: S[K] extends z.ZodType ? z.output<S[K]> : never;
};

/** One entry of `error.details.issues` (contract in Backend/AI/Rules/api.md). */
export interface ValidationIssue {
  location: RequestPart;
  path: string;
  code: string;
  params?: Record<string, unknown>;
}

/** Issue properties worth passing to clients for message interpolation ("max {{maximum}}"). */
const ISSUE_PARAM_KEYS = [
  'expected',
  'minimum',
  'maximum',
  'inclusive',
  'origin',
  'format',
  'values',
  'keys',
  'divisor',
] as const;

const REQUEST_PARTS: readonly RequestPart[] = ['params', 'query', 'body'];

/**
 * Validates request parts against Zod schemas. Pure (takes plain values), so it is unit-tested
 * without Express. All parts are checked, so the client gets every problem at once.
 */
export function validateRequestParts<S extends RequestSchemas>(
  schemas: S,
  parts: Record<RequestPart, unknown>,
): { ok: true; value: ValidatedInput<S> } | { ok: false; issues: ValidationIssue[] } {
  const value: Partial<Record<RequestPart, unknown>> = {};
  const issues: ValidationIssue[] = [];

  for (const part of REQUEST_PARTS) {
    const schema = schemas[part];
    if (!schema) continue;
    const result = schema.safeParse(parts[part]);
    if (result.success) {
      value[part] = result.data;
    } else {
      issues.push(...result.error.issues.map((issue) => toValidationIssue(part, issue)));
    }
  }

  return issues.length > 0
    ? { ok: false, issues }
    : { ok: true, value: value as ValidatedInput<S> };
}

/**
 * Wraps a controller with validation: the handler receives typed, validated input, or the
 * request fails with `400 VALIDATION_FAILED` before the handler runs.
 *
 * Why not a middleware that rewrites `req.query`: in Express 5 `req.query` is a getter and
 * cannot be replaced, and passing input explicitly keeps the handler's types honest.
 */
export function withValidation<S extends RequestSchemas>(
  schemas: S,
  handler: (input: ValidatedInput<S>, req: Request, res: Response) => unknown,
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const result = validateRequestParts(schemas, {
      params: req.params,
      query: req.query,
      body: req.body as unknown,
    });
    if (!result.ok) {
      next(
        new AppError('VALIDATION_FAILED', 'Request validation failed', { issues: result.issues }),
      );
      return;
    }
    await handler(result.value, req, res);
  };
}

function toValidationIssue(location: RequestPart, issue: z.core.$ZodIssue): ValidationIssue {
  const source = issue as unknown as Record<string, unknown>;
  const params: Record<string, unknown> = {};
  for (const key of ISSUE_PARAM_KEYS) {
    const raw = source[key];
    if (raw !== undefined) params[key] = toJsonSafe(raw);
  }
  return {
    location,
    path: issue.path.map(String).join('.'),
    code: issue.code,
    ...(Object.keys(params).length > 0 && { params }),
  };
}

/** Zod may report bigint limits; JSON cannot encode bigint. */
function toJsonSafe(value: unknown): unknown {
  if (typeof value === 'bigint') return Number(value);
  if (Array.isArray(value)) return value.map(toJsonSafe);
  return value;
}
