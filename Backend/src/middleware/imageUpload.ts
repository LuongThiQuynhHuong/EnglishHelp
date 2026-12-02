import type { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';

import { IMAGE_UPLOAD_FIELD } from '../config/constants.js';
import { AppError } from '../shared/errors/AppError.js';

/**
 * Parses a single-image `multipart/form-data` upload into `req.file` (kept in memory).
 *
 * Memory storage on purpose: the bytes are validated (size, type, signature) BEFORE anything
 * touches the disk, and the size limit keeps memory bounded. Multer's own errors are translated
 * here into our error codes, so the rest of the app never sees multer internals.
 */
export function createImageUploadMiddleware(maxBytes: number): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 0 },
  }).single(IMAGE_UPLOAD_FIELD);

  return (req: Request, res: Response, next: NextFunction) => {
    upload(req, res, (error: unknown) => {
      if (error instanceof multer.MulterError) {
        next(toUploadError(error, maxBytes));
        return;
      }
      next(error);
    });
  };
}

function toUploadError(error: multer.MulterError, maxBytes: number): AppError {
  if (error.code === 'LIMIT_FILE_SIZE') {
    return new AppError('IMAGE_TOO_LARGE', `Image exceeds ${String(maxBytes)} bytes`, { maxBytes });
  }
  // Wrong field name, several files, or extra form fields.
  return new AppError('VALIDATION_FAILED', `Invalid upload: ${error.code}`, {
    issues: [{ location: 'body', path: error.field ?? IMAGE_UPLOAD_FIELD, code: 'invalid_value' }],
  });
}
