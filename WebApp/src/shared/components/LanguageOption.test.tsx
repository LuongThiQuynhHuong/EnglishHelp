import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SUPPORTED_LANGUAGES } from '@/config/constants.ts';
import { i18n } from '@/i18n/index.ts';

import { LanguageOption } from './LanguageOption.tsx';

describe('LanguageOption', () => {
  it.each([
    ['en', 'English'],
    ['vi', 'Vietnamese'],
  ] as const)('shows the English name and a flag for %s', (code, name) => {
    const { container } = render(<LanguageOption code={code} />);

    expect(screen.getByText(name)).toBeTruthy();
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    // Decorative: the name next to it is what assistive technology reads.
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('writes each name in the current UI language', async () => {
    await act(async () => {
      await i18n.changeLanguage('vi');
    });

    render(
      <>
        <LanguageOption code="en" />
        <LanguageOption code="vi" />
      </>,
    );

    expect(screen.getByText('Tiếng Anh')).toBeTruthy();
    expect(screen.getByText('Tiếng Việt')).toBeTruthy();
    expect(screen.queryByText('Vietnamese')).toBeNull();
  });

  it('has a flag for every supported language', () => {
    for (const code of SUPPORTED_LANGUAGES) {
      const { container, unmount } = render(<LanguageOption code={code} />);
      expect(container.querySelector('svg')).not.toBeNull();
      unmount();
    }
  });

  it('gives each drawn Union Jack its own clip path ids (the picker draws it twice)', () => {
    const { container } = render(
      <>
        <LanguageOption code="en" />
        <LanguageOption code="en" />
      </>,
    );

    const ids = [...container.querySelectorAll('clipPath')].map((node) => node.id);

    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });
});
