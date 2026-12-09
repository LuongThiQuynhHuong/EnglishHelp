import { StyleSheet, View } from 'react-native';
import { Chip, HelperText, Text } from 'react-native-paper';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { WORD_CLASSES } from '@/config/constants';
import { spacing } from '@/theme/tokens';

interface WordClassPickerProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  disabled?: boolean;
}

/** Word class as tappable chips (one choice): every option visible, no dropdown to open. */
export function WordClassPicker<T extends FieldValues>({
  control,
  name,
  disabled = false,
}: WordClassPickerProps<T>) {
  const { t } = useTranslation();
  const { field, fieldState } = useController({ control, name });
  const message = fieldState.error?.message;

  return (
    <View
      style={styles.container}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('vocabulary.fields.wordClass')}
    >
      <Text variant="labelLarge">{t('vocabulary.fields.wordClass')}</Text>
      <View style={styles.chips}>
        {WORD_CLASSES.map((wordClass) => {
          const selected = field.value === wordClass;
          return (
            <Chip
              key={wordClass}
              selected={selected}
              showSelectedOverlay
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }}
              onPress={() => {
                field.onChange(wordClass);
              }}
            >
              {t(`vocabulary.wordClass.${wordClass}`)}
            </Chip>
          );
        })}
      </View>
      {message !== undefined && (
        <HelperText type="error" style={styles.helper}>
          {message}
        </HelperText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  helper: { paddingHorizontal: 0 },
});
