import dayjs from 'dayjs';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '@/config/constants.ts';

import {
  DAYJS_LOCALES,
  readLanguageHint,
  toSupportedLanguage,
  writeLanguageHint,
} from './languages.ts';
import { resources } from './resources.ts';

/**
 * i18next setup. Imported once for its side effect (main.tsx, test setup) before React renders.
 *
 * Resources are bundled JSON, so initialization is synchronous and works offline. The starting
 * language is the last-used one (startup hint) until the backend settings load
 * (app/SettingsLanguageSync.tsx).
 */
void i18n.use(initReactI18next).init({
  resources,
  lng: readLanguageHint() ?? DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: [...SUPPORTED_LANGUAGES],
  interpolation: { escapeValue: false }, // React already escapes rendered text.
  initAsync: false,
});

// Everything outside React that depends on the language follows i18next. Ant Design's locale
// follows it in AppShell via ConfigProvider.
function syncLanguageSideEffects(lng: string): void {
  const language = toSupportedLanguage(lng);
  document.documentElement.lang = language;
  dayjs.locale(DAYJS_LOCALES[language]);
  writeLanguageHint(language);
}

syncLanguageSideEffects(i18n.language);
i18n.on('languageChanged', syncLanguageSideEffects);

type DynamicTranslate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Translates a key that is only known at runtime (Refine's built-in keys, backend error codes).
 * The typed `t` rejects arbitrary strings by design; this is the single documented escape hatch.
 */
export const translateDynamic: DynamicTranslate = (key, options) =>
  (i18n.t as unknown as DynamicTranslate)(key, options);

export { i18n };
