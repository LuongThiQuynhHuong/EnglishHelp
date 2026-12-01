import { Tag, Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme/tokens.ts';

/**
 * Marks a never-reviewed word (show it when `isNewWord(word)` from shared/utils/isNewWord.ts).
 * Colors: primaryText on primarySubtle (5.1:1), see ui-theme.md. A custom antd Tag color would
 * force white text on the brand green, which fails contrast.
 */
export function NewBadge() {
  const { t } = useTranslation();

  return (
    <Tooltip title={t('vocabulary.newBadgeHint')}>
      <Tag
        style={{
          color: colors.primaryText,
          background: colors.primarySubtle,
          borderColor: colors.primaryText,
          marginInlineEnd: 0,
        }}
      >
        {t('vocabulary.newBadge')}
      </Tag>
    </Tooltip>
  );
}
