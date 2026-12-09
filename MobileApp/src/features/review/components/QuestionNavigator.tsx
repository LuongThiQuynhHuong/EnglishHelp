import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { colors, spacing } from '@/theme/tokens';

import type { QuestionStatus } from '../state/reviewSessionReducer';

interface QuestionNavigatorProps {
  statuses: readonly QuestionStatus[];
  currentIndex: number;
  disabled: boolean;
  onSelect: (index: number) => void;
}

const STATUS_ICONS: Record<QuestionStatus, string | undefined> = {
  answered: 'check',
  skipped: 'minus',
  unanswered: undefined,
};

/**
 * Numbered chips to jump to any question, including skipped ones. Status is shown by icon and in
 * the accessible name, never by color alone; the current question is the selected chip.
 */
export function QuestionNavigator({
  statuses,
  currentIndex,
  disabled,
  onSelect,
}: QuestionNavigatorProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text variant="labelLarge" style={styles.secondary}>
        {t('review.session.navigatorLabel')}
      </Text>
      <View style={styles.chips}>
        {statuses.map((status, index) => {
          const number = index + 1;
          const current = index === currentIndex;
          return (
            <Chip
              // Stable: the question list never changes during a session.
              key={number}
              compact
              icon={STATUS_ICONS[status]}
              selected={current}
              showSelectedCheck={false}
              mode={current ? 'flat' : 'outlined'}
              disabled={disabled}
              accessibilityLabel={t('review.session.navigatorItem', {
                number,
                status: t(`review.status.${status}`),
              })}
              accessibilityState={{ selected: current, disabled }}
              onPress={() => {
                onSelect(index);
              }}
            >
              {String(number)}
            </Chip>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  secondary: { color: colors.textSecondary },
});
