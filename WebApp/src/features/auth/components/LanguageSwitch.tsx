import { Select } from 'antd';
import { useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES, type Language } from '@/config/constants.ts';
import { toSupportedLanguage } from '@/i18n/languages.ts';
import { LanguageOption } from '@/shared/components/LanguageOption.tsx';
import { dimensions } from '@/theme/tokens.ts';

/**
 * Language choice for signed-out screens, where the backend settings (the usual source of the
 * language) cannot be read yet. It only switches the UI; the account's saved language takes over
 * after sign-in (a new account saves this choice, see authProvider.register).
 */
export function LanguageSwitch() {
  const { t, i18n } = useTranslation();

  return (
    <Select<Language>
      size="small"
      aria-label={t('settings.language.title')}
      value={toSupportedLanguage(i18n.language)}
      onChange={(next) => void i18n.changeLanguage(next)}
      options={SUPPORTED_LANGUAGES.map((code) => ({
        value: code,
        label: <LanguageOption code={code} />,
      }))}
      // The list may grow wider than the select, so a long name is never cut off ("Tiếng …").
      popupMatchSelectWidth={false}
      style={{ minWidth: dimensions.languageSelectWidth }}
    />
  );
}
