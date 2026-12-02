import { Flex, Radio, Typography } from 'antd';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { spacing } from '@/theme/tokens.ts';

import { availableFor } from '../setupRules.ts';
import { REVIEW_MODES, type ReviewMode, type ReviewOptions } from '../types.ts';

interface ModePickerProps {
  options: ReviewOptions;
  value: ReviewMode;
  onChange: (mode: ReviewMode) => void;
}

/**
 * The four review modes as radio cards, each with what it does and how many words it can
 * offer. A mode with nothing to offer is disabled and says why.
 */
export function ModePicker({ options, value, onChange }: ModePickerProps) {
  const { t } = useTranslation();
  const labelId = useId();

  return (
    <Flex vertical gap={spacing.xs}>
      <Typography.Text strong id={labelId}>
        {t('review.setup.modeLabel')}
      </Typography.Text>
      <Radio.Group
        aria-labelledby={labelId}
        value={value}
        onChange={(event) => {
          onChange(event.target.value as ReviewMode);
        }}
      >
        <Flex vertical gap={spacing.sm}>
          {REVIEW_MODES.map((mode) => {
            const available = availableFor(options, mode);
            return (
              <Radio key={mode} value={mode} disabled={available === 0}>
                <Flex vertical>
                  <Typography.Text strong>{t(`review.setup.modes.${mode}.label`)}</Typography.Text>
                  <Typography.Text type="secondary">
                    {t(`review.setup.modes.${mode}.description`, { size: options.groupSize })}
                  </Typography.Text>
                  <Typography.Text type="secondary">
                    {available === 0
                      ? t(
                          mode === 'mostMistaken'
                            ? 'review.setup.unavailableMostMistaken'
                            : 'review.setup.unavailable',
                        )
                      : mode === 'group'
                        ? t('review.setup.groupCount', { count: available })
                        : t('review.setup.available', { count: available })}
                  </Typography.Text>
                </Flex>
              </Radio>
            );
          })}
        </Flex>
      </Radio.Group>
    </Flex>
  );
}
