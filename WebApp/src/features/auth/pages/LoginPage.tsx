import { useLogin } from '@refinedev/core';
import { Button, Form, Input } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { AUTH_ROUTES } from '@/config/constants.ts';
import { zodRule } from '@/shared/forms/zodRule.ts';

import type { Credentials } from '../api/authApi.ts';
import { AuthPageFrame } from '../components/AuthPageFrame.tsx';
import { GoogleSignIn } from '../components/GoogleSignIn.tsx';
import { emailSchema, existingPasswordSchema } from '../schemas.ts';

/**
 * Sign in. Refine's `useLogin` calls the auth provider, shows its error (wrong email or
 * password) as a notification, and on success goes to the page the visitor first asked for
 * (`?to=`) or Home. "Continue with Google" is the same sign-in with a Google ID token.
 */
export function LoginPage() {
  const { t } = useTranslation();
  const { mutate: login, isPending } = useLogin<Credentials>();

  return (
    <AuthPageFrame
      title={t('auth.login.title')}
      footer={
        <>
          {t('auth.login.noAccount')}{' '}
          <Link to={AUTH_ROUTES.register}>{t('auth.login.create')}</Link>
        </>
      }
    >
      <Form<Credentials>
        layout="vertical"
        requiredMark={false}
        disabled={isPending}
        onFinish={(values) => {
          login(values);
        }}
      >
        <Form.Item name="email" label={t('auth.fields.email')} rules={[zodRule(emailSchema)]}>
          <Input type="email" autoComplete="email" />
        </Form.Item>
        <Form.Item
          name="password"
          label={t('auth.fields.password')}
          rules={[zodRule(existingPasswordSchema)]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={isPending}>
          {t('auth.login.submit')}
        </Button>
      </Form>
      <GoogleSignIn />
    </AuthPageFrame>
  );
}
