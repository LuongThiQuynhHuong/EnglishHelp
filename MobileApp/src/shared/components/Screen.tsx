import type { ReactElement, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type RefreshControlProps,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme/tokens';

interface ScreenProps {
  children: ReactNode;
  /**
   * `scroll` (default) for forms and detail screens; `fixed` when the screen has its own list
   * (FlatList must not be nested in a ScrollView).
   */
  variant?: 'scroll' | 'fixed';
  /**
   * Safe-area edges to pad. Screens under a navigator header or above the tab bar only need the
   * edges the navigator does not already cover.
   */
  edges?: readonly Edge[];
  /** Optional element pinned under the content (e.g. a primary action within thumb reach). */
  footer?: ReactNode;
  /** Pull-to-refresh for `scroll` screens. */
  refreshControl?: ReactElement<RefreshControlProps>;
}

/** Standard screen frame: background, safe area, padding, keyboard handling. */
export function Screen({
  children,
  variant = 'scroll',
  edges = [],
  footer,
  refreshControl,
}: ScreenProps) {
  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <KeyboardAvoidingView
        style={styles.root}
        // Android resizes the window for the keyboard itself; iOS needs padding.
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {variant === 'scroll' ? (
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.root, styles.fixed]}>{children}</View>
        )}
        {footer !== undefined && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md },
  fixed: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  footer: {
    padding: spacing.md,
    backgroundColor: colors.white,
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
