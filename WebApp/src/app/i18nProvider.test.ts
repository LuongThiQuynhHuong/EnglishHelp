import { describe, expect, it } from 'vitest';

import { toI18nextOptions } from './i18nProvider.ts';

describe('toI18nextOptions (Refine → i18next argument mapping)', () => {
  it('treats a string second argument as the default message', () => {
    expect(toI18nextOptions('Save')).toEqual({ defaultValue: 'Save' });
  });

  it('keeps interpolation values and adds the default message', () => {
    expect(toI18nextOptions({ resource: 'word' }, 'Created')).toEqual({
      resource: 'word',
      defaultValue: 'Created',
    });
  });

  it('passes interpolation through when there is no default message', () => {
    expect(toI18nextOptions({ statusCode: 500 })).toEqual({ statusCode: 500 });
  });

  it('returns empty options for undefined input', () => {
    expect(toI18nextOptions(undefined)).toEqual({});
  });
});
