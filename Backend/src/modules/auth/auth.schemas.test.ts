import { describe, expect, it } from 'vitest';

import { loginBodySchema, registerBodySchema } from './auth.schemas.js';

describe('registerBodySchema', () => {
  it('trims and lowercases the email so one address is one account', () => {
    const result = registerBodySchema.parse({ email: '  Ann@Example.TEST ', password: '12345678' });

    expect(result.email).toBe('ann@example.test');
  });

  it('does not trim the password', () => {
    expect(registerBodySchema.parse({ email: 'a@b.test', password: '  12345678  ' }).password).toBe(
      '  12345678  ',
    );
  });

  it.each([
    ['a missing @', { email: 'ann.example.test', password: '12345678' }],
    ['an empty email', { email: '', password: '12345678' }],
    ['an email over 254 characters', { email: `${'a'.repeat(250)}@b.test`, password: '12345678' }],
    ['a password under 8 characters', { email: 'a@b.test', password: '1234567' }],
    ['a password over 128 characters', { email: 'a@b.test', password: 'x'.repeat(129) }],
    ['a missing password', { email: 'a@b.test' }],
  ])('rejects %s', (_label, body) => {
    expect(registerBodySchema.safeParse(body).success).toBe(false);
  });

  it('accepts a password of exactly 8 and exactly 128 characters', () => {
    expect(
      registerBodySchema.safeParse({ email: 'a@b.test', password: 'x'.repeat(8) }).success,
    ).toBe(true);
    expect(
      registerBodySchema.safeParse({ email: 'a@b.test', password: 'x'.repeat(128) }).success,
    ).toBe(true);
  });
});

describe('loginBodySchema', () => {
  it('normalizes the email like registration', () => {
    expect(loginBodySchema.parse({ email: ' ANN@example.test', password: 'x' }).email).toBe(
      'ann@example.test',
    );
  });

  it('does not enforce the minimum length, so the policy is not revealed', () => {
    expect(loginBodySchema.safeParse({ email: 'a@b.test', password: 'x' }).success).toBe(true);
  });

  it('still rejects an empty or oversized password', () => {
    expect(loginBodySchema.safeParse({ email: 'a@b.test', password: '' }).success).toBe(false);
    expect(
      loginBodySchema.safeParse({ email: 'a@b.test', password: 'x'.repeat(129) }).success,
    ).toBe(false);
  });
});
