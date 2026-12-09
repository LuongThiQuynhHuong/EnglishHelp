import { Card, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import type { Language } from '@/config/constants';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { LanguageSwitch } from '@/shared/components/LanguageSwitch';
import { colors, spacing } from '@/theme/tokens';

import { useUpdateSettings } from '../hooks/useSettings';

/**
 * Language picker. The choice is saved on the backend first; the UI switches only when the save
 * succeeded (SettingsLanguageSync follows the saved value), so a failure keeps the old language.
 */
export function LanguageCard({ language }: { language: Language }) {
  const { t } = useTranslation();
  const showSnackbar = useSnackbar();
  const update = useUpdateSettings();

  return (
    <Card>
      <Card.Title title={t('settings.language.title')} titleVariant="titleMedium" />
      <Card.Content style={styles.content}>
        <Text variant="bodyMedium" style={styles.description}>
          {t('settings.language.description')}
        </Text>
        <LanguageSwitch
          value={update.isPending ? (update.variables.language ?? language) : language}
          disabled={update.isPending}
          onChange={(next) => {
            update.mutate(
              { language: next },
              {
                onError: () => {
                  showSnackbar(t('settings.language.saveFailed'), 'error');
                },
              },
            );
          }}
        />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm },
  description: { color: colors.textSecondary },
});
