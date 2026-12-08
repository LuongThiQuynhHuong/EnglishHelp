import { pipeline } from 'node:stream/promises';

import { Router } from 'express';

import { IMAGE_CACHE_CONTROL, IMAGE_TYPES } from '../../config/constants.js';
import { AppError } from '../../shared/errors/AppError.js';
import { getUserId } from '../../shared/http/currentUser.js';

import type { ImageStorage } from './imageStorage.js';

/**
 * GET /api/v1/images/:key — serves a stored image.
 *
 * - Owner-only: the key must belong to one of the signed-in user's words. Someone else's image,
 *   an orphaned file, a malformed key and an unknown key all answer the same 404, so nothing
 *   reveals what exists on disk or in other accounts.
 * - Content-Type comes from the key's verified extension, never from the client.
 * - `Cross-Origin-Resource-Policy: cross-origin` overrides helmet's `same-origin` default;
 *   without it the WebApp (a different origin) could not display images.
 */
export function createImagesRouter(
  storage: ImageStorage,
  ownsImage: (userId: string, imageKey: string) => Promise<boolean>,
): Router {
  const router = Router();

  router.get('/:key', async (req, res) => {
    const { key } = req.params;
    const image = (await ownsImage(getUserId(res), key)) ? await storage.read(key) : null;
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
