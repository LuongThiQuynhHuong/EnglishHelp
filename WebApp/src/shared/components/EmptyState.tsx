import { Empty, Flex, Typography } from 'antd';
import type { ReactNode } from 'react';

import { spacing } from '@/theme/tokens.ts';

interface EmptyStateProps {
  /** Translated short headline, e.g. "No words yet". */
  title: string;
  /** Translated explanation or hint. */
  description?: string;
  /** Optional call to action, e.g. an "Add your first word" button. */
  action?: ReactNode;
}

/** Shown when a view has nothing to display (no data yet, no search results, …). */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description={
        <Flex vertical gap={spacing.xxs}>
          <Typography.Text strong>{title}</Typography.Text>
          {description && <Typography.Text type="secondary">{description}</Typography.Text>}
        </Flex>
      }
    >
      {action}
    </Empty>
  );
}
