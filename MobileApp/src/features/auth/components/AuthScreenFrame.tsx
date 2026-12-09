import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Icon, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { LanguageSwitch } from '@/shared/components/LanguageSwitch';
import { Screen } from '@/shared/components/Screen';
import { colors, dimensions, spacing } from '@/theme/tokens';

interface AuthScreenFrameProps {
  /** Translated screen title. */
  title: string;
  children: ReactNode;
  /** Link to the other auth screen ("No account yet? Create one"). */
  footer: ReactNode;
}

/**
 * Frame of the sign-in and register screens, which are outside the signed-in navigation: app
 * name, language choice (the account's saved language is not known yet), one card, footer link.
 */
export function AuthScreenFrame({ title, children, footer }: AuthScreenFrameProps) {
  const { t } = useTranslation();

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.brand}>
        <Icon source="book-open-variant" size={dimensions.iconSize.md} color={colors.primaryText} />
        <Text variant="titleMedium">{t('common.appName')}</Text>
      </View>
      <LanguageSwitch />
      <Card mode="elevated">
        <Card.Content style={styles.content}>
          {/* A header role lets screen readers jump to the form by its title. */}
          <Text variant="headlineSmall" accessibilityRole="header">
            {title}
          </Text>
          {children}
        </Card.Content>
      </Card>
      <View style={styles.footer}>{footer}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.lg },
  content: { gap: spacing.sm },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
});
