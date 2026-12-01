import type { I18nProvider } from '@refinedev/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { translateDynamic } from '@/i18n/index.ts';

/**
 * Bridges Refine's i18n API to our i18next instance, so Refine's built-in buttons,
 * notifications and error pages use the same translations as the rest of the app.
 *
 * Why a hook: the provider object is rebuilt when the language changes, which makes Refine's
 * context consumers re-render with the new language.
 */
export function useRefineI18nProvider(): I18nProvider {
  const { i18n } = useTranslation();
  const language = i18n.language;

  return useMemo<I18nProvider>(
    () => ({
      translate: (key: string, options?: unknown, defaultMessage?: string) =>
        translateDynamic(key, toI18nextOptions(options, defaultMessage)),
      changeLocale: (locale: string) => i18n.changeLanguage(locale),
      getLocale: () => language,
    }),
    [i18n, language],
  );
}

/**
 * Refine calls `translate(key, defaultMessage)` OR `translate(key, interpolation, defaultMessage)`.
 * i18next expects a single options object with `defaultValue`.
 */
export function toI18nextOptions(
  options: unknown,
  defaultMessage?: string,
): Record<string, unknown> {
  if (typeof options === 'string') return { defaultValue: options };
  const interpolation =
    typeof options === 'object' && options !== null ? (options as Record<string, unknown>) : {};
  return defaultMessage === undefined
    ? interpolation
    : { ...interpolation, defaultValue: defaultMessage };
}
