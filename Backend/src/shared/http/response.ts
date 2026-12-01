import type { Response } from 'express';

import type { AppError } from '../errors/AppError.js';

/** Success envelope: `{ data, meta? }` (Backend/AI/Rules/api.md). */
export interface SuccessBody<T> {
  data: T;
  meta?: Record<string, unknown>;
}

/** Error envelope: `{ error: { code, message, details? } }`. */
export interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

export function sendData(
  res: Response,
  data: unknown,
  options: { status?: number; meta?: Record<string, unknown> } = {},
): void {
  const body: SuccessBody<unknown> =
    options.meta === undefined ? { data } : { data, meta: options.meta };
  res.status(options.status ?? 200).json(body);
}

export function sendError(res: Response, error: AppError): void {
  const body: ErrorBody = {
    error: {
      code: error.code,
      message: error.message,
      ...(error.details !== undefined && { details: error.details }),
    },
  };
  res.status(error.status).json(body);
}
