import { describe, expect, it } from 'vitest';

import { detectImageExtension, extensionFromFileName, validateImage } from './imageValidation.js';
import { TEST_IMAGE_BYTES } from '../../../tests/fixtures/testImages.js';

const MAX = 1024;

describe('detectImageExtension', () => {
  it.each(Object.entries(TEST_IMAGE_BYTES))(
    'recognizes %s by its signature',
    (extension, bytes) => {
      expect(detectImageExtension(bytes)).toBe(extension);
    },
  );

  it.each([
    ['plain text', Buffer.from('hello world')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['RIFF that is not WebP (WAV)', Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'latin1')],
    ['truncated PNG header', TEST_IMAGE_BYTES.png.subarray(0, 4)],
    ['empty file', Buffer.alloc(0)],
  ])('rejects %s', (_name, bytes) => {
    expect(detectImageExtension(bytes)).toBeNull();
  });
});

describe('extensionFromFileName', () => {
  it.each([
    ['photo.jpg', 'jpg'],
    ['photo.JPEG', 'jpg'],
    ['a.b.png', 'png'],
    ['x.webp', 'webp'],
    ['x.gif', 'gif'],
    ['x.svg', null],
    ['noextension', null],
    ['png', null],
  ])('%s → %s', (name, expected) => {
    expect(extensionFromFileName(name)).toBe(expected);
  });
});

describe('validateImage', () => {
  const valid = {
    data: TEST_IMAGE_BYTES.png,
    mimeType: 'image/png',
    fileName: 'a.png',
    maxBytes: MAX,
  };

  it('accepts when MIME type, extension and signature agree', () => {
    expect(validateImage(valid)).toEqual({ ok: true, extension: 'png' });
    expect(
      validateImage({
        ...valid,
        data: TEST_IMAGE_BYTES.jpg,
        mimeType: 'IMAGE/JPEG',
        fileName: 'A.JPEG',
      }),
    ).toEqual({ ok: true, extension: 'jpg' });
  });

  it.each([
    ['a renamed text file', { data: Buffer.from('not an image'), fileName: 'a.png' }],
    ['JPEG bytes named .png', { data: TEST_IMAGE_BYTES.jpg }],
    ['a lying MIME type', { mimeType: 'image/gif' }],
    ['a wrong extension', { fileName: 'a.gif' }],
    ['an SVG', { data: Buffer.from('<svg/>'), mimeType: 'image/svg+xml', fileName: 'a.svg' }],
  ])('rejects %s as IMAGE_INVALID_TYPE', (_name, override) => {
    expect(validateImage({ ...valid, ...override })).toEqual({
      ok: false,
      code: 'IMAGE_INVALID_TYPE',
    });
  });

  it('rejects files over the limit as IMAGE_TOO_LARGE (checked first)', () => {
    const big = Buffer.concat([TEST_IMAGE_BYTES.png, Buffer.alloc(MAX)]);

    expect(validateImage({ ...valid, data: big })).toEqual({ ok: false, code: 'IMAGE_TOO_LARGE' });
  });
});
