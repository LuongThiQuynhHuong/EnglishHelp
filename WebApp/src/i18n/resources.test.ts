import { describe, expect, it } from 'vitest';

import { SUPPORTED_LANGUAGES } from '@/config/constants.ts';

import { resources } from './resources.ts';

/** Flattens nested translation objects into `[dotted.key, value]` pairs. */
function flatten(node: unknown, prefix = ''): [string, unknown][] {
  if (typeof node !== 'object' || node === null) return [[prefix, node]];
  return Object.entries(node).flatMap(([key, value]) =>
    flatten(value, prefix ? `${prefix}.${key}` : key),
  );
}

const reference = flatten(resources.en.translation);
const referenceKeys = reference.map(([key]) => key).sort();

describe.each(SUPPORTED_LANGUAGES)('translation resources: %s', (language) => {
  const entries = flatten(resources[language].translation);

  it('has exactly the same keys as English', () => {
    expect(entries.map(([key]) => key).sort()).toEqual(referenceKeys);
  });

  it('has only non-empty string values', () => {
    const invalid = entries.filter(([, value]) => typeof value !== 'string' || value.trim() === '');
    expect(invalid).toEqual([]);
  });

  it('keeps the same interpolation variables as English', () => {
    const variables = (value: unknown) =>
      String(value)
        .match(/{{\s*\w+\s*}}/g)
        ?.sort() ?? [];
    const englishByKey = new Map(reference);
    const mismatched = entries.filter(
      ([key, value]) =>
        JSON.stringify(variables(value)) !== JSON.stringify(variables(englishByKey.get(key))),
    );
    expect(mismatched).toEqual([]);
  });
});
