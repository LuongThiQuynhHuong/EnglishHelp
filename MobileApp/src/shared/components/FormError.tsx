import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { colors, radius, spacing } from '@/theme/tokens';

interface FormErrorProps {
  /** Translated headline, e.g. "Could not sign in". */
  title: string;
  /** Translated cause, from getErrorMessage. */
  message: string;
}

/** Error box above a form's submit button, announced to screen readers. */
export function FormError({ title, message }: FormErrorProps) {
  return (
    <View style={styles.box} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text variant="titleSmall" style={styles.text}>
        {title}
      </Text>
      <Text variant="bodyMedium" style={styles.text}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.errorSubtle,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xxs,
  },
  text: { color: colors.error },
});
