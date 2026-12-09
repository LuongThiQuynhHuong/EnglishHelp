import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '@/config/constants';

import {
  getDeviceLanguage,
  readLanguageHint,
  toSupportedLanguage,
  writeLanguageHint,
} from './languages';
import { resources } from './resources';

/**
 * i18next setup. Imported once for its side effect (root layout, test setup) before React renders.
 *
 * Resources are bundled JSON, so initialization is synchronous and works offline. Which language
 * wins (MobileApp/AI/Rules/i18n.md): the backend setting once signed in
 * (providers/SettingsLanguageSync.tsx) > the stored hint (restoreLanguageHint) > the phone's
 * language > English.
 */
void i18n.use(initReactI18next).init({
  resources,
  lng: getDeviceLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: [...SUPPORTED_LANGUAGES],
  interpolation: { escapeValue: false }, // React Native renders text, never HTML.
  initAsync: false,
});

i18n.on('languageChanged', (lng) => void writeLanguageHint(toSupportedLanguage(lng)));

/**
 * Applies the last-used language before the first screen is shown. AsyncStorage is async, so the
 * root layout keeps the splash screen up until this resolves.
 */
export async function restoreLanguageHint(): Promise<void> {
  const hint = await readLanguageHint();
  if (hint !== undefined && hint !== i18n.language) await i18n.changeLanguage(hint);
}

type DynamicTranslate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Translates a key that is only known at runtime (backend error codes, import issue reasons).
 * The typed `t` rejects arbitrary strings by design; this is the single documented escape hatch.
 */
export const translateDynamic: DynamicTranslate = (key, options) =>
  (i18n.t as unknown as DynamicTranslate)(key, options);

export { i18n };
