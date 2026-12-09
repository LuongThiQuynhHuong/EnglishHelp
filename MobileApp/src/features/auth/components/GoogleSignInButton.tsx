import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { getErrorMessage } from '@/shared/api/errorMessages';
import { FormError } from '@/shared/components/FormError';
import { spacing } from '@/theme/tokens';

import { googleSignIn as defaultService, GoogleSignInError } from '../google/googleSignIn';
import type { GoogleSignInService } from '../google/googleSignIn';
import { useAuth } from '../hooks/useAuth';

interface GoogleSignInButtonProps {
  /** Injected by tests; the app uses the configured service. */
  service?: GoogleSignInService;
}

/**
 * "Continue with Google" under the sign-in and register forms. Registering and signing in are one
 * action with Google: the server creates the account on first use. Renders nothing without a Web
 * client ID or in Expo Go (no native module), so the app works without Google set up.
 */
export function GoogleSignInButton({ service = defaultService }: GoogleSignInButtonProps) {
  const { t } = useTranslation();
  const { signInWithGoogle } = useAuth();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  if (!service.available) return null;

  const onPress = async () => {
    setFailure(null);
    setPending(true);
    try {
      const result = await service.requestIdToken();
      // Closing Google's account picker is a choice, not an error.
      if (result.kind === 'token') await signInWithGoogle(result.idToken);
    } catch (error) {
      if (error instanceof GoogleSignInError) {
        // Google's code (e.g. DEVELOPER_ERROR for a wrong SHA-1 or package) is for developers;
        // the token itself is never logged.
        console.warn('Google sign-in failed', { reason: error.reason, code: error.code });
        setFailure(
          t(error.reason === 'playServices' ? 'auth.google.playServices' : 'auth.google.failed'),
        );
      } else {
        setFailure(getErrorMessage(error));
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.separator}>
        <Divider style={styles.line} />
        <Text variant="bodyMedium">{t('auth.google.or')}</Text>
        <Divider style={styles.line} />
      </View>
      {failure !== null && <FormError title={t('auth.google.failedTitle')} message={failure} />}
      <Button
        mode="outlined"
        icon="google"
        onPress={() => void onPress()}
        loading={pending}
        disabled={pending}
      >
        {t('auth.google.continue')}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  separator: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flex: 1 },
});
