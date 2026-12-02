import { describe, expect, it } from 'vitest';

import { IMAGE_MAX_MB, validateImageFile } from './imageFile.ts';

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
