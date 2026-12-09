import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { colors, spacing } from '@/theme/tokens';

import type { QuestionStatus } from '../state/reviewSessionReducer';

interface SessionProgressProps {
  current: number;
  total: number;
  counts: Record<QuestionStatus, number>;
}

/** "Question 4 of 20", a bar of answered questions, and the answered/skipped counts. */
export function SessionProgress({ current, total, counts }: SessionProgressProps) {
  const { t } = useTranslation();
  const label = t('review.session.progress', { current, total });

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text variant="titleSmall">{label}</Text>
        <Text variant="bodySmall" style={styles.secondary}>
          {t('review.session.counts', { answered: counts.answered, skipped: counts.skipped })}
        </Text>
      </View>
      <ProgressBar
        progress={counts.answered / total}
        color={colors.primary}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xxs },
  row: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs },
  secondary: { color: colors.textSecondary },
});
