import { IMAGE_MAX_MB, toPickedImage, validateImageFile } from './imageFile';

const MB = 1024 * 1024;

describe('validateImageFile', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])('accepts %s', (type) => {
    expect(validateImageFile({ type, size: 1000 })).toBeNull();
  });

  it.each(['image/svg+xml', 'application/pdf', 'text/plain', ''])('rejects type %j', (type) => {
    expect(validateImageFile({ type, size: 1000 })).toBe('invalidType');
  });

  it('rejects files over the limit and accepts exactly the limit', () => {
    expect(validateImageFile({ type: 'image/png', size: 5 * MB + 1 })).toBe('tooLarge');
    expect(validateImageFile({ type: 'image/png', size: 5 * MB })).toBeNull();
    expect(IMAGE_MAX_MB).toBe(5);
  });
});

describe('toPickedImage', () => {
  it('names the file after its MIME type, whatever the picker called it', () => {
    expect(
      toPickedImage(
        { uri: 'file:///a/IMG_1.HEIC', mimeType: 'image/png', fileSize: 10 },
        'image/jpeg',
      ),
    ).toEqual({
      image: { uri: 'file:///a/IMG_1.HEIC', type: 'image/png', name: 'image.png', size: 10 },
    });
  });

  it('uses the fallback type when the picker reports none (camera photos)', () => {
    expect(toPickedImage({ uri: 'file:///b' }, 'image/jpeg')).toEqual({
      image: { uri: 'file:///b', type: 'image/jpeg', name: 'image.jpg' },
    });
  });

  it('reports unsupported types and files over the limit', () => {
    expect(toPickedImage({ uri: 'x', mimeType: 'image/heic' }, 'image/jpeg')).toEqual({
      problem: 'invalidType',
    });
    expect(
      toPickedImage({ uri: 'x', mimeType: 'image/gif', fileSize: 5 * MB + 1 }, 'image/jpeg'),
    ).toEqual({
      problem: 'tooLarge',
    });
  });

  it('leaves an unknown size to the backend', () => {
    expect(validateImageFile({ type: 'image/webp' })).toBeNull();
  });
});
