import { contrastRatio } from './contrast';
import { paperTheme } from './paperTheme';
import { colors } from './tokens';

/** WCAG 2.2 AA thresholds. */
const NORMAL_TEXT = 4.5;
const LARGE_TEXT_OR_UI = 3;

describe('contrastRatio', () => {
  it('returns 21 for black on white and 1 for identical colors', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#9ACD32', '#9ACD32')).toBeCloseTo(1, 5);
  });

  it('rejects malformed colors', () => {
    expect(() => contrastRatio('green', '#FFFFFF')).toThrow();
  });
});

// Every color pair the UI actually uses. Adding a pair to the theme means adding it here
// (and to the table in MobileApp/AI/Rules/ui-theme.md).
describe('design token contrast (WCAG 2.2 AA)', () => {
  const textPairs: [name: string, fg: string, bg: string][] = [
    ['body text on white', colors.text, colors.white],
    ['body text on screen background', colors.text, colors.background],
    ['text on brand-green container', colors.text, colors.primary],
    ['primary-colored text on white', colors.primaryText, colors.white],
    ['primary-colored text on screen background', colors.primaryText, colors.background],
    ['white text on filled button', colors.white, colors.primaryText],
    ['text on selected item', colors.text, colors.primarySubtle],
    ['primary-colored text on selected item', colors.primaryText, colors.primarySubtle],
    ['secondary text on white', colors.textSecondary, colors.white],
    ['secondary text on screen background', colors.textSecondary, colors.background],
    ['success text on white', colors.success, colors.white],
    ['warning text on white', colors.warning, colors.white],
    ['error text on white', colors.error, colors.white],
    ['info text on white', colors.info, colors.white],
    ['error text on error background', colors.error, colors.errorSubtle],
    ['success text on success background', colors.success, colors.successSubtle],
  ];

  it.each(textPairs)('%s meets 4.5:1', (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(NORMAL_TEXT);
  });

  it('interactive borders (secondary on white) meet 3:1 for non-text UI', () => {
    expect(contrastRatio(colors.secondary, colors.white)).toBeGreaterThanOrEqual(LARGE_TEXT_OR_UI);
  });

  it('documents why the brand green is never Paper primary (text) color', () => {
    expect(contrastRatio(colors.primary, colors.white)).toBeLessThan(NORMAL_TEXT);
    expect(paperTheme.colors.primary).toBe(colors.primaryText);
  });
});
