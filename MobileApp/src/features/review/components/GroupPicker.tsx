import { StyleSheet, View } from 'react-native';
import { RadioButton, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { formatDate } from '@/shared/utils/formatDate';
import { spacing } from '@/theme/tokens';

import type { ReviewGroup } from '../types';

interface GroupPickerProps {
  groups: readonly ReviewGroup[];
  value: number;
  onChange: (groupIndex: number) => void;
}

/** One radio row per group: its number, size and the dates its words were added. */
export function GroupPicker({ groups, value, onChange }: GroupPickerProps) {
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.container}>
      <Text variant="titleMedium">{t('review.setup.groupLabel')}</Text>
      <RadioButton.Group
        value={String(value)}
        onValueChange={(next) => {
          onChange(Number(next));
        }}
      >
        {groups.map((group) => (
          <RadioButton.Item
            key={group.index}
            value={String(group.index)}
            mode="android"
            position="leading"
            labelStyle={styles.label}
            label={t('review.setup.group', {
              index: group.index,
              count: group.size,
              from: formatDate(group.from, i18n.language),
              to: formatDate(group.to, i18n.language),
            })}
          />
        ))}
      </RadioButton.Group>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: { textAlign: 'left' },
});
