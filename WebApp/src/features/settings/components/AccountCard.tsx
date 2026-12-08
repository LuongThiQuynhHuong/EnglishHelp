import { LogoutOutlined } from '@ant-design/icons';
import { useGetIdentity, useLogout } from '@refinedev/core';
import { Button, Card, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

import type { AuthUser } from '@/features/auth/api/authApi.ts';

/** Who is signed in, with a Log out button (the menu has one too). */
export function AccountCard() {
  const { t } = useTranslation();
  const { data: user } = useGetIdentity<AuthUser>();
  const { mutate: logout, isPending } = useLogout();

  return (
    <Card title={t('settings.account.title')}>
      {user !== undefined && (
        <Typography.Paragraph>
          {t('settings.account.signedInAs')} <Typography.Text strong>{user.email}</Typography.Text>
        </Typography.Paragraph>
      )}
      <Button
        icon={<LogoutOutlined />}
        loading={isPending}
        onClick={() => {
          logout();
        }}
      >
        {t('buttons.logout')}
      </Button>
    </Card>
  );
}
