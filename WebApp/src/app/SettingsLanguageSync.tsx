import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useSettings } from '@/features/settings/hooks/useSettings.ts';
import { toSupportedLanguage } from '@/i18n/languages.ts';

/**
 * Makes the backend's language win (WebApp/AI/Rules/i18n.md → Language source of truth).
 *
 * The app starts in the startup-hint language; once GET /settings answers, or after the
 * Settings page saves a new language, the UI switches to the stored one. i18next's
 * `languageChanged` handler then updates <html lang>, dayjs and the hint. If settings cannot be
 * loaded, the hint language simply stays (pages show their own errors).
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
