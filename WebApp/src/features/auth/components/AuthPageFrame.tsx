import { ReadOutlined } from '@ant-design/icons';
import { Card, Flex, Typography } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Page } from '@/shared/components/Page.tsx';
import { dimensions, spacing } from '@/theme/tokens.ts';

import { LanguageSwitch } from './LanguageSwitch.tsx';

interface AuthPageFrameProps {
  /** Translated page title (also the browser tab title). */
  title: string;
  children: ReactNode;
  /** Link to the other auth page ("No account yet? Create one"). */
  footer: ReactNode;
}

/** Centered card for the login and register pages, which live outside the app layout. */
export function AuthPageFrame({ title, children, footer }: AuthPageFrameProps) {
  const { t } = useTranslation();

  return (
    <Flex
      vertical
      align="center"
      justify="center"
      style={{ minHeight: '100vh', padding: spacing.lg }}
    >
      <div style={{ width: '100%', maxWidth: dimensions.authCardMaxWidth }}>
        <Flex justify="space-between" align="center" style={{ marginBottom: spacing.md }}>
          <Typography.Text strong>
            <ReadOutlined /> {t('common.appName')}
          </Typography.Text>
          <LanguageSwitch />
        </Flex>
        <Page title={title}>
          <Card>{children}</Card>
          <Typography.Paragraph style={{ marginTop: spacing.md, textAlign: 'center' }}>
            {footer}
          </Typography.Paragraph>
        </Page>
      </div>
    </Flex>
  );
}
