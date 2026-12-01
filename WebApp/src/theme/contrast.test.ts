import { describe, expect, it } from 'vitest';

import { contrastRatio } from './contrast.ts';
import { colors } from './tokens.ts';

/** WCAG 2.2 AA thresholds. */
const NORMAL_TEXT = 4.5;
const LARGE_TEXT_OR_UI = 3;

describe('contrastRatio', () => {
  it('returns 21 for black on white and 1 for identical colors', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#9ACD32', '#9ACD32')).toBeCloseTo(1, 5);
  });

  it('is symmetric', () => {
    expect(contrastRatio(colors.primary, colors.white)).toBeCloseTo(
      contrastRatio(colors.white, colors.primary),
      10,
    );
  });

  it('rejects malformed colors', () => {
    expect(() => contrastRatio('green', '#FFFFFF')).toThrow();
  });
});

// Every color pair the UI actually uses. Adding a pair to the theme means adding it here
// (and to the table in WebApp/AI/Rules/ui-theme.md).
describe('design token contrast (WCAG 2.2 AA)', () => {
  const textPairs: [name: string, fg: string, bg: string][] = [
    ['body text on white', colors.text, colors.white],
    ['body text on page background', colors.text, colors.background],
    ['primary button text (black on primary)', colors.text, colors.primary],
    ['primary-colored text on white', colors.primaryText, colors.white],
    ['primary-colored text on page background', colors.primaryText, colors.background],
    ['selected menu item text', colors.text, colors.primarySubtle],
    ['secondary text on white', colors.textSecondary, colors.white],
    ['secondary text on page background', colors.textSecondary, colors.background],
    ['success text on white', colors.success, colors.white],
    ['warning text on white', colors.warning, colors.white],
    ['error text on white', colors.error, colors.white],
    ['info text on white', colors.info, colors.white],
  ];

  it.each(textPairs)('%s meets 4.5:1', (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(NORMAL_TEXT);
  });

  it('interactive borders (secondary on white) meet 3:1 for non-text UI', () => {
    expect(contrastRatio(colors.secondary, colors.white)).toBeGreaterThanOrEqual(LARGE_TEXT_OR_UI);
  });

  it('documents why white text is never used on the primary color', () => {
    expect(contrastRatio(colors.white, colors.primary)).toBeLessThan(NORMAL_TEXT);
  });
});
