import { StyleSheet, View } from 'react-native';
import { RadioButton, Text, TouchableRipple } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { colors, radius, spacing } from '@/theme/tokens';

import { availableFor } from '../setupRules';
import { REVIEW_MODES, type ReviewMode, type ReviewOptions } from '../types';

interface ModePickerProps {
  options: ReviewOptions;
  value: ReviewMode;
  onChange: (mode: ReviewMode) => void;
}

/**
 * The four review modes as radio rows, each with what it does and how many words it can offer.
 * A mode with nothing to offer is disabled and says why.
 */
export function ModePicker({ options, value, onChange }: ModePickerProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text variant="titleMedium">{t('review.setup.modeLabel')}</Text>
      <View accessibilityRole="radiogroup" style={styles.list}>
        {REVIEW_MODES.map((mode) => {
          const available = availableFor(options, mode);
          const disabled = available === 0;
          const selected = value === mode;
          const availability = disabled
            ? t(
                mode === 'mostMistaken'
                  ? 'review.setup.unavailableMostMistaken'
                  : 'review.setup.unavailable',
              )
            : mode === 'group'
              ? t('review.setup.groupCount', { count: available })
              : t('review.setup.available', { count: available });
          return (
            <TouchableRipple
              key={mode}
              disabled={disabled}
              onPress={() => {
                onChange(mode);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }}
              style={[styles.row, selected && styles.selected]}
            >
              <View style={styles.rowContent}>
                <RadioButton.Android
                  value={mode}
                  status={selected ? 'checked' : 'unchecked'}
                  disabled={disabled}
                />
                <View style={styles.text}>
                  <Text variant="titleSmall">{t(`review.setup.modes.${mode}.label`)}</Text>
                  <Text variant="bodyMedium" style={styles.secondary}>
                    {t(`review.setup.modes.${mode}.description`, { size: options.groupSize })}
                  </Text>
                  <Text variant="bodySmall" style={styles.secondary}>
                    {availability}
                  </Text>
                </View>
              </View>
            </TouchableRipple>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  list: { gap: spacing.xs },
  row: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.secondary,
    backgroundColor: colors.white,
  },
  selected: { backgroundColor: colors.primarySubtle, borderColor: colors.primaryText },
  rowContent: { flexDirection: 'row', alignItems: 'flex-start', padding: spacing.xs },
  text: { flex: 1, gap: spacing.xxs, paddingTop: spacing.xs },
  secondary: { color: colors.textSecondary },
});
