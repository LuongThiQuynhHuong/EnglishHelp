import { CheckOutlined, MinusOutlined } from '@ant-design/icons';
import { Button, Flex, Typography } from 'antd';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { spacing } from '@/theme/tokens.ts';

import type { QuestionStatus } from '../state/reviewSessionReducer.ts';

interface QuestionNavigatorProps {
  statuses: readonly QuestionStatus[];
  currentIndex: number;
  disabled: boolean;
  onSelect: (index: number) => void;
}

const STATUS_ICONS: Record<QuestionStatus, ReactNode> = {
  answered: <CheckOutlined aria-hidden />,
  skipped: <MinusOutlined aria-hidden />,
  unanswered: null,
};

/**
 * Numbered chips to jump to any question, including skipped ones. Status is shown by icon and
 * in the accessible name, never by color alone; the current question is the primary chip.
 */
export function QuestionNavigator({
  statuses,
  currentIndex,
  disabled,
  onSelect,
}: QuestionNavigatorProps) {
  const { t } = useTranslation();
  const labelId = useId();

  return (
    <nav aria-labelledby={labelId}>
      <Typography.Text type="secondary" id={labelId}>
        {t('review.session.navigatorLabel')}
      </Typography.Text>
      <Flex wrap gap={spacing.xs} style={{ marginTop: spacing.xs }}>
        {statuses.map((status, index) => {
          const number = index + 1;
          return (
            <Button
              // Stable: the question list never changes during a session.
              key={number}
              size="small"
              type={index === currentIndex ? 'primary' : 'default'}
              icon={STATUS_ICONS[status]}
              disabled={disabled}
              aria-current={index === currentIndex ? 'step' : undefined}
              aria-label={t('review.session.navigatorItem', {
                number,
                status: t(`review.status.${status}`),
              })}
              onClick={() => {
                onSelect(index);
              }}
            >
              {number}
            </Button>
          );
        })}
      </Flex>
    </nav>
  );
}
