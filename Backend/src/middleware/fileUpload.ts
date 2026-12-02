import type { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';

import { AppError } from '../shared/errors/AppError.js';
import type { ErrorCode } from '../shared/errors/errorCodes.js';

export interface FileUploadOptions {
  /** Multipart field that carries the file. */
  field: string;
  maxBytes: number;
  /** Error code when the file exceeds `maxBytes` (IMAGE_TOO_LARGE, PAYLOAD_TOO_LARGE). */
  tooLargeCode: Extract<ErrorCode, 'IMAGE_TOO_LARGE' | 'PAYLOAD_TOO_LARGE'>;
}

/**
 * Parses a single-file `multipart/form-data` upload into `req.file` (kept in memory). Used for
 * image uploads and backup imports.
 *
 * Memory storage on purpose: the bytes are validated (size, type, signature, JSON structure)
 * BEFORE anything touches the disk, and the size limit keeps memory bounded. Multer's own
 * errors are translated here into our error codes, so the rest of the app never sees multer.
 */
export function createFileUploadMiddleware({
  field,
  maxBytes,
  tooLargeCode,
}: FileUploadOptions): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 0 },
  }).single(field);

  return (req: Request, res: Response, next: NextFunction) => {
    upload(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        next(toUploadError(error, { field, maxBytes, tooLargeCode }));
        return;
      }
      next(error);
    });
  };
}

function toUploadError(error: multer.MulterError, options: FileUploadOptions): AppError {
  if (error.code === 'LIMIT_FILE_SIZE') {
    return new AppError(options.tooLargeCode, `File exceeds ${String(options.maxBytes)} bytes`, {
      maxBytes: options.maxBytes,
    });
  }
  // Wrong field name, several files, or extra form fields.
  return new AppError('VALIDATION_FAILED', `Invalid upload: ${error.code}`, {
    issues: [{ location: 'body', path: error.field ?? options.field, code: 'invalid_value' }],
  });
}

/** `req.file` missing: the request was not multipart, or used another field name. */
export function missingFileError(field: string): AppError {
  return new AppError('VALIDATION_FAILED', `Missing file in field "${field}"`, {
    issues: [{ location: 'body', path: field, code: 'invalid_type', params: { expected: 'file' } }],
  });
}
