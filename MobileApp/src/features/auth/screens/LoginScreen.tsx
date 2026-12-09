import { router } from 'expo-router';
import { Button, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { ROUTES } from '@/config/routes';
import { FormError } from '@/shared/components/FormError';
import { FormTextInput } from '@/shared/components/FormTextInput';

import { AuthScreenFrame } from '../components/AuthScreenFrame';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { useAuth } from '../hooks/useAuth';
import { loginFormSchema, type LoginFormValues } from '../schemas';
import { useAuthForm } from '../useAuthForm';

const FIELDS = ['email', 'password'] as const;

/**
 * Sign in. On success the auth state changes and the route guard shows the signed-in tabs
 * (src/app/_layout.tsx), so this screen does not navigate itself.
 */
export function LoginScreen() {
  const { t } = useTranslation();
  const { signIn } = useAuth();
  const { form, failure, onSubmit, submitting } = useAuthForm<LoginFormValues>(
    loginFormSchema,
    { email: '', password: '' },
    FIELDS,
    signIn,
  );

  return (
    <AuthScreenFrame
      title={t('auth.login.title')}
      footer={
        <>
          <Text>{t('auth.login.noAccount')}</Text>
          <Button
            mode="text"
            onPress={() => {
              router.replace(ROUTES.register);
            }}
          >
            {t('auth.login.create')}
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
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        disabled={submitting}
        onSubmitEditing={() => void onSubmit()}
      />
      {failure !== null && <FormError title={t('auth.login.failedTitle')} message={failure} />}
      <Button
        mode="contained"
        onPress={() => void onSubmit()}
        loading={submitting}
        disabled={submitting}
      >
        {t('auth.login.submit')}
      </Button>
      <GoogleSignInButton />
    </AuthScreenFrame>
  );
}
