import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';

import { colors, spacing } from '@/theme/tokens';

interface LoadingStateProps {
  /** Translated text under the spinner; omit for a bare spinner. */
  message?: string;
}

/** Centered spinner for a view whose data is loading. */
export function LoadingState({ message }: LoadingStateProps) {
  return (
    <View style={styles.container} accessibilityRole="progressbar" accessibilityLabel={message}>
      <ActivityIndicator size="large" />
      {message !== undefined && <Text style={styles.message}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  message: { color: colors.textSecondary },
});
