import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';

type TextInputProps = Omit<
  ComponentProps<typeof TextInput>,
  'value' | 'onChangeText' | 'onBlur' | 'error'
>;

interface FormTextInputProps<
  T extends FieldValues,
  TOutput extends FieldValues,
> extends TextInputProps {
  /** `TOutput` is the schema's parsed type when it differs from the text values (e.g. numbers). */
  control: Control<T, unknown, TOutput>;
  name: Path<T>;
  /** Translated hint shown under the input while there is no error. */
  hint?: string;
}

/**
 * Paper text input bound to a react-hook-form field: shows the (already translated) validation
 * message under the input, or the hint when the value is valid.
 */
export function FormTextInput<T extends FieldValues, TOutput extends FieldValues = T>({
  control,
  name,
  hint,
  ...inputProps
}: FormTextInputProps<T, TOutput>) {
  const { field, fieldState } = useController({ control, name });
  const message = fieldState.error?.message;

  return (
    <View>
      <TextInput
        mode="outlined"
        // Paper draws the label as decoration only; screen readers need it as the field's name.
        accessibilityLabel={typeof inputProps.label === 'string' ? inputProps.label : undefined}
        {...inputProps}
        value={typeof field.value === 'string' ? field.value : ''}
        onChangeText={field.onChange}
        onBlur={field.onBlur}
        error={message !== undefined}
      />
      {message !== undefined ? (
        <HelperText type="error" style={styles.helper}>
          {message}
        </HelperText>
      ) : (
        hint !== undefined && (
          <HelperText type="info" style={styles.helper}>
            {hint}
          </HelperText>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  helper: { paddingHorizontal: 0 },
});
