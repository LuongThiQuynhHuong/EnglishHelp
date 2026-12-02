import { pipeline } from 'node:stream/promises';

import { Router } from 'express';

import { IMAGE_CACHE_CONTROL, IMAGE_TYPES } from '../../config/constants.js';
import { AppError } from '../../shared/errors/AppError.js';

import type { ImageStorage } from './imageStorage.js';

/**
 * GET /api/v1/images/:key — serves a stored image.
 *
 * - Malformed and unknown keys both answer 404 (no hint about what exists on disk).
 * - Content-Type comes from the key's verified extension, never from the client.
 * - `Cross-Origin-Resource-Policy: cross-origin` overrides helmet's `same-origin` default;
 *   without it the WebApp (a different origin) could not display images.
 */
export function createImagesRouter(storage: ImageStorage): Router {
  const router = Router();

  router.get('/:key', async (req, res) => {
    const image = await storage.read(req.params.key);
    if (image === null) {
      throw new AppError('IMAGE_NOT_FOUND', 'Image not found');
    }
    res.set({
      'Content-Type': IMAGE_TYPES[image.extension],
      'Content-Length': String(image.size),
      'Cache-Control': IMAGE_CACHE_CONTROL,
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    await pipeline(image.stream, res);
  });

  return router;
}
