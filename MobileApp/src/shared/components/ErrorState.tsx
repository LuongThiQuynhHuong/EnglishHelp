import { StyleSheet, View } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { getErrorMessage } from '@/shared/api/errorMessages';
import { colors, dimensions, spacing } from '@/theme/tokens';

interface ErrorStateProps {
  /** The failure to explain (ApiError or anything else). */
  error: unknown;
  /** Re-runs the failed request. Omit when retrying cannot help. */
  onRetry?: () => void;
  retrying?: boolean;
  /** Optional translated headline; defaults to the error message itself. */
  title?: string;
}

/**
 * Localized error + Retry for any data view (MobileApp/AI/Rules/ui-theme.md). Never falls back to
 * other data: the user sees what failed and can try again once the backend is back.
 */
export function ErrorState({ error, onRetry, retrying = false, title }: ErrorStateProps) {
  const { t } = useTranslation();
  const message = getErrorMessage(error);

  return (
    <View style={styles.container} accessibilityRole="alert">
      <Icon source="alert-circle-outline" size={dimensions.iconSize.lg} color={colors.warning} />
      <Text variant="titleMedium" style={styles.center}>
        {title ?? message}
      </Text>
      {title !== undefined && (
        <Text variant="bodyMedium" style={[styles.center, styles.secondary]}>
          {message}
        </Text>
      )}
      {onRetry && (
        <Button
          mode="contained"
          icon="refresh"
          loading={retrying}
          disabled={retrying}
          onPress={onRetry}
        >
          {t('common.retry')}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  center: { textAlign: 'center' },
  secondary: { color: colors.textSecondary },
});
