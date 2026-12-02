import { useNotification } from '@refinedev/core';
import { Card, Select, Typography } from 'antd';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES, type Language } from '@/config/constants.ts';
import { LANGUAGE_NAMES } from '@/i18n/languages.ts';
import { getErrorMessage } from '@/shared/api/errorMessages.ts';
import { dimensions } from '@/theme/tokens.ts';

import { useUpdateSettings } from '../hooks/useSettings.ts';

/**
 * Language picker. The choice is saved on the backend first; the UI switches only when the save
 * succeeded (SettingsLanguageSync follows the saved value), so a failure keeps the old language.
 */
export function LanguageCard({ language }: { language: Language }) {
  const { t } = useTranslation();
  const labelId = useId();
  const { open } = useNotification();
  const update = useUpdateSettings();

  return (
    <Card title={t('settings.language.title')}>
      <Typography.Paragraph type="secondary" id={labelId}>
        {t('settings.language.description')}
      </Typography.Paragraph>
      <Select<Language>
        aria-labelledby={labelId}
        value={update.isPending ? update.variables.language : language}
        loading={update.isPending}
        disabled={update.isPending}
        onChange={(next) => {
          update.mutate(
            { language: next },
            {
              onError: (error) => {
                open?.({
                  type: 'error',
                  message: t('settings.language.saveFailed'),
                  description: getErrorMessage(error),
                });
              },
            },
          );
        }}
        options={SUPPORTED_LANGUAGES.map((code) => ({
          value: code,
          // `lang` lets screen readers pronounce each name in its own language.
          label: <span lang={code}>{LANGUAGE_NAMES[code]}</span>,
        }))}
        style={{ minWidth: dimensions.selectMinWidth }}
      />
    </Card>
  );
}
