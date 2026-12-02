import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buffer } from 'node:stream/consumers';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { parseImageKey } from './imageStorage.js';
import { createLocalImageStorage } from './localImageStorage.js';
import { TEST_IMAGE_BYTES } from '../../../tests/fixtures/testImages.js';

describe('parseImageKey', () => {
  it('accepts server-generated keys', () => {
    expect(parseImageKey('0193b1c2-0000-7000-8000-000000000001.png')).toEqual({ extension: 'png' });
  });

  it.each([
    '../../.env',
    '..\\secret.png',
    '0193b1c2-0000-7000-8000-000000000001.svg',
    '0193B1C2-0000-7000-8000-000000000001.png',
    'cat.png',
    '0193b1c2-0000-7000-8000-000000000001.png/../x',
    '',
  ])('rejects %j', (key) => {
    expect(parseImageKey(key)).toBeNull();
  });
});

describe('local image storage', () => {
  let parent: string;
  let directory: string;

  beforeEach(() => {
    parent = mkdtempSync(join(tmpdir(), 'eh-storage-test-'));
    directory = join(parent, 'nested', 'images');
  });

  afterEach(() => {
    rmSync(parent, { recursive: true, force: true });
  });

  it('creates its directory and stores bytes under a new "<uuid>.<ext>" key', async () => {
    const storage = createLocalImageStorage(directory);

    const key = await storage.save(TEST_IMAGE_BYTES.png, 'png');

    expect(parseImageKey(key)).toEqual({ extension: 'png' });
    expect(readdirSync(directory)).toEqual([key]);
  });

  it('reads back the same bytes with size and extension', async () => {
    const storage = createLocalImageStorage(directory);
    const key = await storage.save(TEST_IMAGE_BYTES.gif, 'gif');

    const image = await storage.read(key);

    expect(image?.size).toBe(TEST_IMAGE_BYTES.gif.byteLength);
    expect(image?.extension).toBe('gif');
    expect(image && (await buffer(image.stream))).toEqual(TEST_IMAGE_BYTES.gif);
  });

  it('returns null for unknown or malformed keys, never reading outside its folder', async () => {
    const storage = createLocalImageStorage(directory);
    writeFileSync(join(parent, 'secret.png'), 'secret');

    expect(await storage.read('0193b1c2-0000-7000-8000-000000000001.png')).toBeNull();
    expect(await storage.read('../secret.png')).toBeNull();
  });

  it('removes files, and treats removing a missing or malformed key as a no-op', async () => {
    const storage = createLocalImageStorage(directory);
    const key = await storage.save(TEST_IMAGE_BYTES.jpg, 'jpg');
    writeFileSync(join(parent, 'keep.png'), 'keep');

    await storage.remove(key);
    await storage.remove(key);
    await storage.remove('../keep.png');

    expect(readdirSync(directory)).toEqual([]);
    expect(existsSync(join(parent, 'keep.png'))).toBe(true);
  });
});
