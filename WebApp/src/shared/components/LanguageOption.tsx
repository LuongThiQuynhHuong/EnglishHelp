import { useId, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';

import type { Language } from '@/config/constants.ts';
import { dimensions, spacing } from '@/theme/tokens.ts';

/**
 * Flags are drawn as SVG, not emoji: Windows has no flag emoji font, so "🇬🇧" would show as the
 * letters "GB". They are decorative (the language name is next to them), hence `aria-hidden`.
 */
function UnionJackFlag() {
  // The two clip paths need ids that are unique per rendered flag (the picker draws it twice).
  const id = useId();
  const frame = `${id}-frame`;
  const diagonals = `${id}-diagonals`;
  return (
    <svg
      aria-hidden="true"
      width={dimensions.flagWidth}
      height={dimensions.flagHeight}
      viewBox="0 0 60 30"
      preserveAspectRatio="none"
    >
      <clipPath id={frame}>
        <path d="M0,0 v30 h60 v-30 z" />
      </clipPath>
      <clipPath id={diagonals}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <g clipPath={`url(#${frame})`}>
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path
          d="M0,0 L60,30 M60,0 L0,30"
          clipPath={`url(#${diagonals})`}
          stroke="#C8102E"
          strokeWidth="4"
        />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
}

function VietnamFlag() {
  return (
    <svg
      aria-hidden="true"
      width={dimensions.flagWidth}
      height={dimensions.flagHeight}
      viewBox="0 0 30 20"
      preserveAspectRatio="none"
    >
      <rect width="30" height="20" fill="#DA251D" />
      <polygon fill="#FFFF00" points="15,4 11.47,14.85 20.71,8.15 9.29,8.15 18.53,14.85" />
    </svg>
  );
}

const FLAGS: Record<Language, ComponentType> = {
  en: UnionJackFlag,
  vi: VietnamFlag,
};

/**
 * One entry of a language picker: the flag and the language's name in the current UI language
 * ("Vietnamese" / "Tiếng Việt", `common.languages.*`).
 */
export function LanguageOption({ code }: { code: Language }) {
  const { t } = useTranslation();
  const Flag = FLAGS[code];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.xs }}>
      <Flag />
      {t(`common.languages.${code}`)}
    </span>
  );
}
