import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { REVIEW_QUANTITY_PRESETS } from '@/config/constants';
import { spacing } from '@/theme/tokens';

import { isValidQuantity } from '../setupRules';

interface QuantityPickerProps {
  value: number | null;
  /** Largest allowed quantity: min(eligible words, session maximum). */
  max: number;
  onChange: (value: number | null) => void;
}

/** Digits only: anything else (sign, decimal point) is not a valid quantity. */
const WHOLE_NUMBER = /^\d+$/;

/**
 * Presets 10 / 20 / 30 (each disabled when larger than `max`) plus a custom number. Both edit the
 * same value; a preset looks selected when the value equals it.
 */
export function QuantityPicker({ value, max, onChange }: QuantityPickerProps) {
  const { t } = useTranslation();
  // The text box keeps what was typed ("", "1"), even while it is not a valid number yet.
  const [customText, setCustomText] = useState('');
  const invalid = !isValidQuantity(value, max);

  return (
    <View style={styles.container}>
      <Text variant="titleMedium">{t('review.setup.quantityLabel')}</Text>
      <SegmentedButtons
        value={
          value !== null && (REVIEW_QUANTITY_PRESETS as readonly number[]).includes(value)
            ? String(value)
            : ''
        }
        onValueChange={(next) => {
          setCustomText('');
          onChange(Number(next));
        }}
        buttons={REVIEW_QUANTITY_PRESETS.map((preset) => ({
          value: String(preset),
          label: String(preset),
          disabled: preset > max,
        }))}
      />
      <TextInput
        mode="outlined"
        label={t('review.setup.custom')}
        keyboardType="number-pad"
        value={customText}
        error={invalid}
        onChangeText={(text) => {
          setCustomText(text);
          const trimmed = text.trim();
          onChange(WHOLE_NUMBER.test(trimmed) ? Number(trimmed) : null);
        }}
      />
      {invalid && (
        <HelperText type="error" style={styles.helper}>
          {t('review.setup.quantityRange', { max })}
        </HelperText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  helper: { paddingHorizontal: 0 },
});
