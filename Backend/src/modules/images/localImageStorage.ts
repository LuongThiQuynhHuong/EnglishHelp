import { randomUUID } from 'node:crypto';
import { createReadStream, mkdirSync } from 'node:fs';
import { stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { parseImageKey, type ImageStorage } from './imageStorage.js';

/**
 * ImageStorage on the local disk: one flat directory of "<uuid>.<ext>" files.
 *
 * The directory is created at startup (synchronously, once). Every path is derived from a key
 * that passed `parseImageKey`, and is re-checked to sit directly inside the directory, so a
 * crafted key can never reach another file.
 */
export function createLocalImageStorage(directory: string): ImageStorage {
  const root = resolve(directory);
  mkdirSync(root, { recursive: true });

  function pathFor(key: string): string | null {
    if (parseImageKey(key) === null) return null;
    const path = resolve(root, key);
    return dirname(path) === root ? path : null;
  }

  return {
    async save(data, extension) {
      const key = `${randomUUID()}.${extension}`;
      // 'wx' fails instead of overwriting, should a UUID ever collide.
      await writeFile(resolve(root, key), data, { flag: 'wx' });
      return key;
    },

    async read(key) {
      const path = pathFor(key);
      const parsed = parseImageKey(key);
      if (path === null || parsed === null) return null;
      try {
        const { size } = await stat(path);
        return { stream: createReadStream(path), size, extension: parsed.extension };
      } catch (error) {
        if (isMissingFile(error)) return null;
        throw error;
      }
    },

    async remove(key) {
      const path = pathFor(key);
      if (path === null) return;
      try {
        await unlink(path);
      } catch (error) {
        if (!isMissingFile(error)) throw error;
      }
    },
  };
}

function isMissingFile(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}
