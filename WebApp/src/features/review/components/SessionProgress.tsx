import { Flex, Progress, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

import { colors, spacing } from '@/theme/tokens.ts';

import type { QuestionStatus } from '../state/reviewSessionReducer.ts';

interface SessionProgressProps {
  current: number;
  total: number;
  counts: Record<QuestionStatus, number>;
}

/** "Question 4 of 20", a bar of answered questions, and the answered/skipped counts. */
export function SessionProgress({ current, total, counts }: SessionProgressProps) {
  const { t } = useTranslation();
  const label = t('review.session.progress', { current, total });

  return (
    <Flex vertical gap={spacing.xxs}>
      <Flex justify="space-between" wrap gap={spacing.xs}>
        <Typography.Text strong>{label}</Typography.Text>
        <Typography.Text type="secondary">
          {t('review.session.counts', { answered: counts.answered, skipped: counts.skipped })}
        </Typography.Text>
      </Flex>
      <Progress
        percent={Math.round((counts.answered / total) * 100)}
        showInfo={false}
        strokeColor={colors.primary}
        aria-label={label}
      />
    </Flex>
  );
}
