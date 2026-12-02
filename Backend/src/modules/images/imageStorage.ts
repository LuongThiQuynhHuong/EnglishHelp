import type { Readable } from 'node:stream';

import type { ImageExtension } from '../../config/constants.js';

export interface StoredImage {
  stream: Readable;
  size: number;
  extension: ImageExtension;
}

/**
 * Where image bytes live. Services depend on this interface only, never on `fs`, so local disk
 * can later be swapped for cloud storage or an online image source (spec requirement).
 */
export interface ImageStorage {
  /** Stores the bytes under a new, server-generated key ("<uuid>.<ext>") and returns the key. */
  save(data: Uint8Array, extension: ImageExtension): Promise<string>;
  /** Null when the key is malformed or nothing is stored under it. */
  read(key: string): Promise<StoredImage | null>;
  /** Idempotent: removing a missing (or malformed) key is not an error. */
  remove(key: string): Promise<void>;
}

const IMAGE_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif|webp)$/;

/**
 * Validates a storage key and returns its extension. Keys come back from URLs, so this strict
 * pattern is the first defense against path traversal ("../../.env") and odd file names.
 */
export function parseImageKey(key: string): { extension: ImageExtension } | null {
  const extension = IMAGE_KEY_PATTERN.exec(key)?.[1];
  return extension === undefined ? null : { extension: extension as ImageExtension };
}
