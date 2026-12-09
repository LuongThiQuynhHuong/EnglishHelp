import { router } from 'expo-router';
import { Button, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { AUTH_LIMITS } from '@/config/constants';
import { ROUTES } from '@/config/routes';
import { FormError } from '@/shared/components/FormError';
import { FormTextInput } from '@/shared/components/FormTextInput';

import { AuthScreenFrame } from '../components/AuthScreenFrame';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { useAuth } from '../hooks/useAuth';
import { registerFormSchema, type RegisterFormValues } from '../schemas';
import { useAuthForm } from '../useAuthForm';

const FIELDS = ['email', 'password', 'confirmPassword'] as const;

/**
 * Create an account; it is signed in at once. The first account ever created also adopts any
 * words saved before accounts existed (Backend/AI/Features/auth.md).
 */
export function RegisterScreen() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const { form, failure, onSubmit, submitting } = useAuthForm<RegisterFormValues>(
    registerFormSchema,
    { email: '', password: '', confirmPassword: '' },
    FIELDS,
    ({ email, password }) => register({ email, password }),
  );

  return (
    <AuthScreenFrame
      title={t('auth.register.title')}
      footer={
        <>
          <Text>{t('auth.register.haveAccount')}</Text>
          <Button
            mode="text"
            onPress={() => {
              router.replace(ROUTES.login);
            }}
          >
            {t('auth.register.signIn')}
          </Button>
        </>
      }
    >
      <FormTextInput
        control={form.control}
        name="email"
        label={t('auth.fields.email')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        disabled={submitting}
      />
      <FormTextInput
        control={form.control}
        name="password"
        label={t('auth.fields.password')}
        hint={t('auth.register.passwordHint', { minimum: AUTH_LIMITS.passwordMin })}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        disabled={submitting}
      />
      <FormTextInput
        control={form.control}
        name="confirmPassword"
        label={t('auth.fields.confirmPassword')}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        disabled={submitting}
        onSubmitEditing={() => void onSubmit()}
      />
      {failure !== null && <FormError title={t('auth.register.failedTitle')} message={failure} />}
      <Button
        mode="contained"
        onPress={() => void onSubmit()}
        loading={submitting}
        disabled={submitting}
      >
        {t('auth.register.submit')}
      </Button>
      <GoogleSignInButton />
    </AuthScreenFrame>
  );
}
