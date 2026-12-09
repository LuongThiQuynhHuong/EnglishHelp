import { SegmentedButtons } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES, type Language } from '@/config/constants';
import { isSupportedLanguage, toSupportedLanguage } from '@/i18n/languages';

interface LanguageSwitchProps {
  /** Selected language; defaults to the current UI language. */
  value?: Language;
  /** Defaults to switching the UI language only (signed-out screens). */
  onChange?: (language: Language) => void;
  disabled?: boolean;
}

/**
 * Two-way language picker. Language names come from `common.languages.*`, so they read in the
 * current UI language ("Vietnamese" / "Tiếng Việt").
 */
export function LanguageSwitch({ value, onChange, disabled = false }: LanguageSwitchProps) {
  const { t, i18n } = useTranslation();

  return (
    <SegmentedButtons
      value={value ?? toSupportedLanguage(i18n.language)}
      onValueChange={(next) => {
        if (!isSupportedLanguage(next)) return;
        if (onChange) onChange(next);
        else void i18n.changeLanguage(next);
      }}
      buttons={SUPPORTED_LANGUAGES.map((code) => ({
        value: code,
        label: t(`common.languages.${code}`),
        disabled,
        accessibilityLabel: t(`common.languages.${code}`),
      }))}
    />
  );
}
