import type { ConfigProviderProps } from 'antd';
import enUS from 'antd/locale/en_US';
import viVN from 'antd/locale/vi_VN';
import 'dayjs/locale/vi';

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_HINT_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  type Language,
} from '@/config/constants.ts';

export function isSupportedLanguage(value: string): value is Language {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Narrows i18next's free-form language string (e.g. "en-US") to a supported language. */
export function toSupportedLanguage(value: string | undefined): Language {
  const base = value?.split('-')[0] ?? '';
  return isSupportedLanguage(base) ? base : DEFAULT_LANGUAGE;
}

/**
 * Each language in its own name (endonym), deliberately NOT translated: a user who cannot read
 * the current UI language must still recognize their own.
 */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  vi: 'Tiếng Việt',
};

/** Ant Design component texts (date pickers, pagination, Empty, …) per language. */
export const ANTD_LOCALES: Record<Language, ConfigProviderProps['locale']> = {
  en: enUS,
  vi: viVN,
};

/** dayjs locale ids per language ('vi' is registered by the import above). */
export const DAYJS_LOCALES: Record<Language, string> = {
  en: 'en',
  vi: 'vi',
};

// Storage access is wrapped because it can throw (privacy mode, blocked storage). The hint is
// optional, so failures are ignored rather than surfaced.
export function readLanguageHint(): Language | undefined {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_HINT_STORAGE_KEY);
    return stored !== null && isSupportedLanguage(stored) ? stored : undefined;
  } catch {
    return undefined;
  }
}

export function writeLanguageHint(language: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_HINT_STORAGE_KEY, language);
  } catch {
    // Storage unavailable: the next start simply falls back to the default language.
  }
}
