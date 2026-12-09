import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';

import { useAuth } from '@/features/auth/hooks/useAuth';
import { spacing } from '@/theme/tokens';

/**
 * Who is signed in, with Log out. Signing out switches to the sign-in screen by itself: the root
 * layout guards the route groups with the auth status.
 */
export function AccountCard() {
  const { t } = useTranslation();
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <Card>
      <Card.Title title={t('settings.account.title')} titleVariant="titleMedium" />
      {user !== null && (
        <Card.Content style={styles.content}>
          <Text variant="labelMedium">{t('settings.account.signedInAs')}</Text>
          <Text variant="bodyLarge">{user.email}</Text>
        </Card.Content>
      )}
      <Card.Actions>
        <Button
          mode="outlined"
          icon="logout"
          loading={signingOut}
          disabled={signingOut}
          onPress={() => {
            setSigningOut(true);
            // signOut never rejects (see AuthProvider); this screen unmounts once it resolves.
            void signOut();
          }}
        >
          {t('settings.account.logout')}
        </Button>
      </Card.Actions>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xxs },
});
