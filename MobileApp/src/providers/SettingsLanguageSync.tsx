import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useSettings } from '@/features/settings/hooks/useSettings';
import { toSupportedLanguage } from '@/i18n/languages';

/**
 * Makes the backend's language win (MobileApp/AI/Rules/i18n.md → Language source of truth).
 * Mounted only while signed in. Once GET /settings answers, or after the Settings screen saves a
 * new language, the UI switches to the stored one; i18next then updates the startup hint. If
 * settings cannot be loaded, the current language simply stays (screens show their own errors).
 */
export function SettingsLanguageSync() {
  const { data } = useSettings();
  const { i18n } = useTranslation();
  const language = data?.language;

  useEffect(() => {
    if (language !== undefined && toSupportedLanguage(i18n.language) !== language) {
      void i18n.changeLanguage(language);
    }
  }, [language, i18n]);

  return null;
}
