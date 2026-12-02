import { Flex, InputNumber, Radio, Typography } from 'antd';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { REVIEW_QUANTITY_PRESETS } from '@/config/constants.ts';
import { dimensions, spacing } from '@/theme/tokens.ts';

import { isValidQuantity } from '../setupRules.ts';

interface QuantityPickerProps {
  value: number | null;
  /** Largest allowed quantity: min(eligible words, session maximum). */
  max: number;
  onChange: (value: number | null) => void;
}

/**
 * Presets 10 / 20 / 30 (each disabled when larger than `max`) plus a custom number. Both edit
 * the same value; a preset looks selected when the value equals it.
 */
export function QuantityPicker({ value, max, onChange }: QuantityPickerProps) {
  const { t } = useTranslation();
  const labelId = useId();
  const errorId = useId();
  const invalid = !isValidQuantity(value, max);

  return (
    <Flex vertical gap={spacing.xs}>
      <Typography.Text strong id={labelId}>
        {t('review.setup.quantityLabel')}
      </Typography.Text>
      <Flex gap={spacing.sm} wrap align="center">
        <Radio.Group
          aria-labelledby={labelId}
          optionType="button"
          buttonStyle="solid"
          value={value}
          onChange={(event) => {
            onChange(event.target.value as number);
          }}
          options={REVIEW_QUANTITY_PRESETS.map((preset) => ({
            label: String(preset),
            value: preset,
            disabled: preset > max,
          }))}
        />
        <InputNumber
          aria-label={t('review.setup.custom')}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          placeholder={t('review.setup.custom')}
          min={1}
          max={max}
          precision={0}
          value={value}
          status={invalid ? 'error' : undefined}
          onChange={(next) => {
            onChange(next);
          }}
          style={{ width: dimensions.numberInputWidth }}
        />
      </Flex>
      {invalid && (
        <Typography.Text type="danger" id={errorId}>
          {t('review.setup.quantityRange', { max })}
        </Typography.Text>
      )}
    </Flex>
  );
}
