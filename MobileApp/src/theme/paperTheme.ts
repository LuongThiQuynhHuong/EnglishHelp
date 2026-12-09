import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

import { colors, radius } from './tokens';

/**
 * Maps the design tokens onto React Native Paper's Material 3 theme (the mobile counterpart of
 * WebApp/src/theme/antdTheme.ts).
 *
 * Paper paints TEXT buttons, links, focused input labels and switches in `primary`. The brand
 * green is unreadable as text (1.9:1 on white), so Paper's `primary` is the darker `primaryText`
 * (white text on it, 5.6:1). The brand green is used where Paper draws a container with dark
 * content on it (`primaryContainer`: FAB, selected chips). Every pair is checked in
 * contrast.test.ts; the table is in MobileApp/AI/Rules/ui-theme.md.
 */
export const paperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: radius.md,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primaryText,
    onPrimary: colors.white,
    primaryContainer: colors.primary,
    onPrimaryContainer: colors.text,
    secondary: colors.textSecondary,
    onSecondary: colors.white,
    secondaryContainer: colors.primarySubtle,
    onSecondaryContainer: colors.text,
    background: colors.background,
    onBackground: colors.text,
    surface: colors.white,
    onSurface: colors.text,
    surfaceVariant: colors.background,
    onSurfaceVariant: colors.textSecondary,
    outline: colors.secondary,
    outlineVariant: colors.borderSubtle,
    error: colors.error,
    onError: colors.white,
    errorContainer: colors.errorSubtle,
    onErrorContainer: colors.error,
    backdrop: colors.backdrop,
  },
};
