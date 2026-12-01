import { Flex, Typography } from 'antd';
import { useEffect, useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { dimensions, spacing } from '@/theme/tokens.ts';

interface PageProps {
  /** Translated page title: shown as the main heading and used for the browser tab title. */
  title: string;
  /** Optional actions shown next to the title (e.g. an "Add word" button). */
  extra?: ReactNode;
  children: ReactNode;
}

/**
 * Standard page frame: one `<h2>` heading (the app name in the sider is the brand), optional
 * actions, readable max width. Also keeps `document.title` in sync, including after a
 * language change.
 */
export function Page({ title, extra, children }: PageProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const documentTitle = t('common.documentTitle', { page: title });

  useEffect(() => {
    document.title = documentTitle;
  }, [documentTitle]);

  return (
    <section
      aria-labelledby={headingId}
      style={{ maxWidth: dimensions.contentMaxWidth, marginInline: 'auto' }}
    >
      <Flex
        align="center"
        justify="space-between"
        wrap
        gap={spacing.sm}
        style={{ marginBottom: spacing.lg }}
      >
        <Typography.Title level={2} id={headingId} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        {extra}
      </Flex>
      {children}
    </section>
  );
}
