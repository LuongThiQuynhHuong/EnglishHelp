import { useRegister } from '@refinedev/core';
import { Button, Form, Input } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { AUTH_LIMITS, AUTH_ROUTES } from '@/config/constants.ts';
import { zodRule } from '@/shared/forms/zodRule.ts';

import type { Credentials } from '../api/authApi.ts';
import { AuthPageFrame } from '../components/AuthPageFrame.tsx';
import { GoogleSignIn } from '../components/GoogleSignIn.tsx';
import { emailSchema, newPasswordSchema } from '../schemas.ts';

interface RegisterValues extends Credentials {
  confirmPassword: string;
}

/**
 * Create an account. The new account is signed in at once. The first account ever created also
 * adopts any words saved before accounts existed (Backend/AI/Features/auth.md). "Continue with
 * Google" creates the account too (or signs in, when it exists): one action on both pages.
 */
export function RegisterPage() {
  const { t } = useTranslation();
  const { mutate: register, isPending } = useRegister<Credentials>();

  return (
    <AuthPageFrame
      title={t('auth.register.title')}
      footer={
        <>
          {t('auth.register.haveAccount')}{' '}
          <Link to={AUTH_ROUTES.login}>{t('auth.register.signIn')}</Link>
        </>
      }
    >
      <Form<RegisterValues>
        layout="vertical"
        requiredMark={false}
        disabled={isPending}
        onFinish={({ email, password }) => {
          register({ email, password });
        }}
      >
        <Form.Item name="email" label={t('auth.fields.email')} rules={[zodRule(emailSchema)]}>
          <Input type="email" autoComplete="email" />
        </Form.Item>
        <Form.Item
          name="password"
          label={t('auth.fields.password')}
          extra={t('auth.register.passwordHint', { minimum: AUTH_LIMITS.passwordMin })}
          rules={[zodRule(newPasswordSchema)]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label={t('auth.fields.confirmPassword')}
          dependencies={['password']}
          rules={[
            ({ getFieldValue }) => ({
              validator: (_rule, value: unknown) =>
                value === undefined || value === getFieldValue('password')
                  ? Promise.resolve()
                  : Promise.reject(new Error(t('auth.register.passwordMismatch'))),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={isPending}>
          {t('auth.register.submit')}
        </Button>
      </Form>
      <GoogleSignIn />
    </AuthPageFrame>
  );
}
