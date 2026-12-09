/**
 * Design tokens: the ONLY place where visual values are defined.
 *
 * The palette is the WebApp's (WebApp/src/theme/tokens.ts) so both clients look like one product.
 * Components read tokens directly in `StyleSheet.create` or through the Paper theme
 * (`paperTheme.ts`). Never write a literal color, size, spacing, radius or elevation inside a
 * component. Contrast rules: MobileApp/AI/Rules/ui-theme.md (enforced by `contrast.test.ts`).
 */

export const colors = {
  // Brand palette (from the requirements)
  primary: '#9ACD32',
  secondary: '#889682',
  white: '#FFFFFF',
  text: '#000000',

  /**
   * Primary-colored TEXT and filled buttons. The brand primary is only 1.9:1 on white, so
   * anything that must be read uses this darker shade (5.6:1); the brand green stays decorative.
   */
  primaryText: '#4A7300',
  /** Tinted background for selected/active items (black text on it is 18.9:1). */
  primarySubtle: '#EEF6E0',

  textSecondary: '#4A5046',
  /** Screen background behind white cards and surfaces. */
  background: '#F6F8F3',
  /** Decorative dividers only; interactive borders use `secondary` (≥ 3:1 on white). */
  borderSubtle: '#E3E7DF',
  /** Dimmed layer behind dialogs. */
  backdrop: 'rgba(0, 0, 0, 0.4)',

  success: '#2E7D32',
  warning: '#8A5300',
  error: '#C62828',
  info: '#1F6FB2',
  /** Background of error messages and incorrect answers (error text on it stays ≥ 4.5:1). */
  errorSubtle: '#FDECEC',
  /** Background of success messages and correct answers. */
  successSubtle: '#E8F5E9',
} as const;

/** System fonts only (no font download, works offline); both platforms' fonts cover Vietnamese. */
export const typography = {
  fontSize: { xs: 12, sm: 14, md: 16, lg: 18, xl: 20 },
  headingSize: { h1: 32, h2: 26, h3: 22, h4: 18 },
  fontWeight: { regular: '400', medium: '500', semibold: '600' },
  /** Line height = font size × this factor. */
  lineHeightFactor: 1.5,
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

/** Paper/Material elevation levels (0–5) used for surfaces. */
export const elevation = {
  flat: 0,
  card: 1,
  raised: 2,
} as const;

export const dimensions = {
  /** Minimum touch target (Android/Material guidance is 48dp). */
  touchTarget: 48,
  /** Vocabulary images: list thumbnail, form preview and detail screen. */
  thumbnailSize: 56,
  imagePreviewHeight: 200,
  imageDetailHeight: 240,
  /** Review question image. */
  reviewImageHeight: 180,
  /** Hairline borders drawn by our own components (Paper draws its own). */
  borderWidth: 1,
  /** Icon sizes in tab bar, empty states and list rows. */
  iconSize: { sm: 18, md: 24, lg: 48 },
  /** Status badge diameter in the review question navigator. */
  navigatorItemSize: 40,
  /** Width of a percentage/stat number column. */
  statMinWidth: 96,
  /** Tallest a dialog's scrolling body grows before it scrolls (keeps its buttons on screen). */
  dialogMaxHeight: 420,
} as const;

/** Opacity for pressed or disabled custom elements. */
export const opacity = {
  pressed: 0.7,
  disabled: 0.4,
} as const;
