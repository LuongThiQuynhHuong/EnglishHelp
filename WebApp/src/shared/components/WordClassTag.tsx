import { Tag } from 'antd';
import { useTranslation } from 'react-i18next';

import type { WordClass } from '@/config/constants.ts';

interface WordClassTagProps {
  wordClass: WordClass;
}

/** Word class (noun, verb, …) as a small neutral tag, labelled in the current language. */
export function WordClassTag({ wordClass }: WordClassTagProps) {
  const { t } = useTranslation();

  // `marginInlineEnd: 0` so it sits flush in a Flex with a gap, like NewBadge.
  return <Tag style={{ marginInlineEnd: 0 }}>{t(`vocabulary.wordClass.${wordClass}`)}</Tag>;
}
