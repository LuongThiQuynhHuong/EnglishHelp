import type { ThemeConfig } from 'antd';

import { colors, dimensions, radius, shadows, spacing, typography } from './tokens.ts';

/**
 * Maps our design tokens onto Ant Design's theme system.
 *
 * Ant Design uses `colorPrimary` for both fills and some TEXT. Our primary (#9ACD32) works as a
 * fill with black text but fails contrast as text on white, so the component overrides below
 * switch primary-colored text to `colors.primaryText` and primary-filled controls to black text.
 * Add an override here whenever a component renders primary-colored text.
 */
export const antdTheme: ThemeConfig = {
  token: {
    colorPrimary: colors.primary,
    colorLink: colors.primaryText,
    colorLinkHover: colors.text,
    colorLinkActive: colors.text,
    colorSuccess: colors.success,
    colorWarning: colors.warning,
    colorError: colors.error,
    colorInfo: colors.info,
    colorText: colors.text,
    colorTextSecondary: colors.textSecondary,
    colorTextDescription: colors.textSecondary,
    colorBgLayout: colors.background,
    colorBgContainer: colors.white,
    colorBorder: colors.secondary,
    colorBorderSecondary: colors.borderSubtle,

    fontFamily: typography.fontFamily,
    fontSize: typography.fontSize.md,
    fontSizeSM: typography.fontSize.sm,
    fontSizeLG: typography.fontSize.lg,
    fontSizeXL: typography.fontSize.xl,
    fontSizeHeading1: typography.headingSize.h1,
    fontSizeHeading2: typography.headingSize.h2,
    fontSizeHeading3: typography.headingSize.h3,
    fontSizeHeading4: typography.headingSize.h4,
    lineHeight: typography.lineHeight,

    borderRadius: radius.md,
    borderRadiusSM: radius.sm,
    borderRadiusLG: radius.lg,
    boxShadow: shadows.raised,
    boxShadowTertiary: shadows.card,

    controlHeight: dimensions.controlHeight,
    controlHeightLG: dimensions.controlHeightLarge,
    padding: spacing.md,
    paddingSM: spacing.sm,
    paddingXS: spacing.xs,
    paddingLG: spacing.lg,
    margin: spacing.md,
    marginSM: spacing.sm,
    marginXS: spacing.xs,
    marginLG: spacing.lg,
  },
  components: {
    Button: {
      // Primary button: black text on the brand green (11.2:1).
      primaryColor: colors.text,
      // Default button hover/active: keep text readable instead of light green.
      defaultHoverColor: colors.primaryText,
      defaultHoverBorderColor: colors.primaryText,
      defaultActiveColor: colors.text,
      defaultActiveBorderColor: colors.text,
      fontWeight: typography.fontWeight.medium,
    },
    Menu: {
      itemSelectedColor: colors.text,
      itemSelectedBg: colors.primarySubtle,
      itemHoverColor: colors.text,
    },
    Radio: {
      buttonSolidCheckedColor: colors.text,
    },
    Layout: {
      siderBg: colors.white,
      headerBg: colors.white,
      bodyBg: colors.background,
    },
  },
};
