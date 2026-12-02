import { ExportOutlined } from '@ant-design/icons';
import { Button, Flex } from 'antd';
import { useTranslation } from 'react-i18next';

import { spacing } from '@/theme/tokens.ts';

import { buildDictionaryUrl, DICTIONARY_IDS } from './dictionaryLinks.ts';

/**
 * Oxford / Cambridge buttons for a word. They open the dictionary's own page in a new tab
 * (`noopener noreferrer`: the opened site gets no handle on this window or our URL). These are
 * the only features that need internet access.
 */
export function DictionaryLinkButtons({ word }: { word: string }) {
  const { t } = useTranslation();

  return (
    <Flex gap={spacing.xs} wrap>
      {DICTIONARY_IDS.map((dictionary) => (
        <Button
          key={dictionary}
          href={buildDictionaryUrl(dictionary, word)}
          target="_blank"
          rel="noopener noreferrer"
          icon={<ExportOutlined />}
          iconPosition="end"
          aria-label={`${t(`dictionary.${dictionary}`)} (${t('dictionary.opensInNewTab')})`}
        >
          {t(`dictionary.${dictionary}`)}
        </Button>
      ))}
    </Flex>
  );
}
