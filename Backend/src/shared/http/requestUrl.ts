import type { Request } from 'express';

import { API_PREFIX } from '../../config/constants.js';

/**
 * Absolute base URL for image links, derived from the incoming request
 * (e.g. `http://127.0.0.1:3000/api/v1/images`).
 *
 * Why from the request: the same API may be reached as localhost, 127.0.0.1, a LAN IP, or over
 * HTTPS. Building the URL from what the client actually used keeps image links working for every
 * client without an extra "public URL" setting.
 */
export function getImageBaseUrl(req: Request): string {
  const host = req.get('host') ?? 'localhost';
  return `${req.protocol}://${host}${API_PREFIX}/images`;
}

/** Absolute URL of a stored image, or null when there is none. The key itself stays internal. */
export function toImageUrl(imageBaseUrl: string, imageKey: string | null): string | null {
  return imageKey === null ? null : `${imageBaseUrl}/${encodeURIComponent(imageKey)}`;
}
