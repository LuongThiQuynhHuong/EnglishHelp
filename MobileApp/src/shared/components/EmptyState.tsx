import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { colors, dimensions, spacing } from '@/theme/tokens';

interface EmptyStateProps {
  /** Translated short headline, e.g. "No words yet". */
  title: string;
  /** Translated explanation or hint. */
  description?: string;
  /** Optional call to action, e.g. an "Add your first word" button. */
  action?: ReactNode;
  /** Material Community icon name. */
  icon?: string;
}

/** Shown when a view has nothing to display (no data yet, no search results, …). */
export function EmptyState({
  title,
  description,
  action,
  icon = 'inbox-outline',
}: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <Icon source={icon} size={dimensions.iconSize.lg} color={colors.secondary} />
      <Text variant="titleMedium" style={styles.center}>
        {title}
      </Text>
      {description !== undefined && (
        <Text variant="bodyMedium" style={[styles.center, styles.secondary]}>
          {description}
        </Text>
      )}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  center: { textAlign: 'center' },
  secondary: { color: colors.textSecondary },
});
