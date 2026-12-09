import { StyleSheet } from 'react-native';
import { Badge } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { colors, typography } from '@/theme/tokens';

/** Marks a word that was never reviewed (shared/utils/isNewWord.ts). */
export function NewBadge() {
  const { t } = useTranslation();
  return (
    <Badge
      style={styles.badge}
      size={typography.fontSize.xl}
      accessibilityLabel={t('vocabulary.newBadgeHint')}
    >
      {t('vocabulary.newBadge')}
    </Badge>
  );
}

const styles = StyleSheet.create({
  // Black on the brand green (11.2:1); white would be unreadable (ui-theme.md).
  badge: { alignSelf: 'center', backgroundColor: colors.primary, color: colors.text },
});
