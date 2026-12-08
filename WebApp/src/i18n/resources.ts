import type { Language } from '@/config/constants.ts';

import enAuth from './locales/en/auth.json';
import enBackup from './locales/en/backup.json';
import enCommon from './locales/en/common.json';
import enDictionary from './locales/en/dictionary.json';
import enErrors from './locales/en/errors.json';
import enHome from './locales/en/home.json';
import enNavigation from './locales/en/navigation.json';
import enRefine from './locales/en/refine.json';
import enReview from './locales/en/review.json';
import enSearch from './locales/en/search.json';
import enSettings from './locales/en/settings.json';
import enValidation from './locales/en/validation.json';
import enVocabulary from './locales/en/vocabulary.json';
import viAuth from './locales/vi/auth.json';
import viBackup from './locales/vi/backup.json';
import viCommon from './locales/vi/common.json';
import viDictionary from './locales/vi/dictionary.json';
import viErrors from './locales/vi/errors.json';
import viHome from './locales/vi/home.json';
import viNavigation from './locales/vi/navigation.json';
import viRefine from './locales/vi/refine.json';
import viReview from './locales/vi/review.json';
import viSearch from './locales/vi/search.json';
import viSettings from './locales/vi/settings.json';
import viValidation from './locales/vi/validation.json';
import viVocabulary from './locales/vi/vocabulary.json';

/**
 * Translation resources.
 *
 * Each area file is mounted under a top-level key of the same name, so keys read as
 * `t('vocabulary.addWord')`. `refine.json` is spread at the ROOT because Refine requests fixed
 * key names (`buttons.save`, `notifications.success`, …).
 *
 * `en` is the reference shape. Typing `vi` as `typeof en` makes a missing Vietnamese key a
 * compile error; `resources.test.ts` additionally checks for extra or empty keys.
 */
export const en = {
  ...enRefine,
  common: enCommon,
  auth: enAuth,
  navigation: enNavigation,
  home: enHome,
  vocabulary: enVocabulary,
  dictionary: enDictionary,
  search: enSearch,
  review: enReview,
  settings: enSettings,
  backup: enBackup,
  errors: enErrors,
  validation: enValidation,
};

export const vi: typeof en = {
  ...viRefine,
  common: viCommon,
  auth: viAuth,
  navigation: viNavigation,
  home: viHome,
  vocabulary: viVocabulary,
  dictionary: viDictionary,
  search: viSearch,
  review: viReview,
  settings: viSettings,
  backup: viBackup,
  errors: viErrors,
  validation: viValidation,
};

export type TranslationResources = typeof en;

export const resources: Record<Language, { translation: TranslationResources }> = {
  en: { translation: en },
  vi: { translation: vi },
};
