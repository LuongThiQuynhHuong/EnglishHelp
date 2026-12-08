import { describe, expect, it } from 'vitest';

import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    const stored = await hashPassword('correct horse battery staple');

    expect(await verifyPassword('correct horse battery staple', stored)).toBe(true);
    expect(await verifyPassword('correct horse battery stapl', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('uses a fresh random salt, so equal passwords hash differently', async () => {
    const [first, second] = await Promise.all([
      hashPassword('same-password'),
      hashPassword('same-password'),
    ]);

    expect(first).not.toBe(second);
    expect(await verifyPassword('same-password', first)).toBe(true);
    expect(await verifyPassword('same-password', second)).toBe(true);
  });

  it('stores the algorithm and cost parameters and never the password itself', async () => {
    const stored = await hashPassword('hunter2hunter2');

    expect(stored).toMatch(/^scrypt\$16384\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(stored).not.toContain('hunter2');
  });

  it('treats a malformed stored hash as "does not match" instead of throwing', async () => {
    for (const broken of [
      '',
      'plaintext',
      'scrypt$1$2$3',
      'bcrypt$16384$8$1$c2FsdA==$a2V5',
      'scrypt$x$8$1$c2FsdA==$a2V5',
      'scrypt$16384$8$1$c2FsdA==$',
      'scrypt$3$8$1$c2FsdA==$a2V5', // N is not a power of two: scrypt refuses it
      'scrypt$16384$8$1$c2FsdA==$a2V5$extra',
    ]) {
      expect(await verifyPassword('anything', broken)).toBe(false);
    }
  });
});
