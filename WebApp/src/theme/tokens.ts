/**
 * Design tokens: the ONLY place where visual values are defined.
 *
 * Components read these through the Ant Design theme (`antdTheme.ts`, `theme.useToken()`) or
 * import them directly for custom styles. Never write a literal color, size, spacing, radius or
 * shadow inside a component. Contrast rules for every color pair: WebApp/AI/Rules/ui-theme.md
 * (enforced by `contrast.test.ts`).
 */

export const colors = {
  // Brand palette (from the requirements)
  primary: '#9ACD32',
  secondary: '#889682',
  white: '#FFFFFF',
  text: '#000000',

  /**
   * Primary-colored TEXT (links, selected menu item, hover states). The brand primary is only
   * 1.9:1 on white, so text that should "look primary" uses this darker shade (5.6:1).
   */
  primaryText: '#4A7300',
  /** Tinted background for selected/active items (black text on it is 18.9:1). */
  primarySubtle: '#EEF6E0',

  textSecondary: '#4A5046',
  /** Page background behind white cards and surfaces. */
  background: '#F6F8F3',
  /** Decorative dividers only; interactive borders use `secondary` (≥ 3:1 on white). */
  borderSubtle: '#E3E7DF',

  success: '#2E7D32',
  warning: '#8A5300',
  error: '#C62828',
  info: '#1F6FB2',
} as const;

export const typography = {
  // System fonts only: no network font loading (the app must work offline). All of these
  // include Vietnamese diacritics.
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif",
  fontSize: { sm: 14, md: 16, lg: 18, xl: 20 },
  headingSize: { h1: 32, h2: 26, h3: 22, h4: 18 },
  fontWeight: { regular: 400, medium: 500, semibold: 600 },
  lineHeight: 1.5,
} as const;

/** 4px-based spacing scale. */
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 4,
  md: 8,
  lg: 12,
  pill: 999,
} as const;

export const shadows = {
  card: '0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04)',
  raised: '0 4px 12px rgba(0, 0, 0, 0.10)',
} as const;

export const dimensions = {
  /** Comfortable touch targets (≥ 40px) for the review session on phones. */
  controlHeight: 40,
  controlHeightLarge: 48,
  siderWidth: 220,
  /** Caps line length on wide screens for readability. */
  contentMaxWidth: 1200,
  /** Vocabulary images: form preview and detail page. */
  imagePreviewMaxWidth: 320,
  imagePreviewMaxHeight: 240,
  /** Number inputs (custom review quantity, group size). */
  numberInputWidth: 160,
  /** Short selects (language). */
  selectMinWidth: 200,
  /**
   * Header height on phones. Must equal the offset at which Refine's ThemedSider pins its
   * drawer (menu) button (64px), so the button sits just below the header.
   */
  mobileHeaderHeight: 64,
  /** Hairline borders drawn by our own components (antd draws its own). */
  borderWidth: 1,
  /** Review answer input: wide enough for phrases, full width on phones. */
  answerInputMaxWidth: 480,
  /** Login and register card: narrow, one column, full width on phones. */
  authCardMaxWidth: 420,
  /** Language picker: wide enough for the flag and "Vietnamese" (the list may be wider still). */
  languageSelectWidth: 150,
  /** Flag icon beside a language name (3:2 ratio is close to both flags drawn). */
  flagWidth: 20,
  flagHeight: 14,
} as const;
