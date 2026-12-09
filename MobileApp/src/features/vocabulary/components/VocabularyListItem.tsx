import { StyleSheet, View } from 'react-native';
import { List, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { HighlightedText } from '@/shared/components/HighlightedText';
import { NewBadge } from '@/shared/components/NewBadge';
import { VocabularyImage } from '@/shared/components/VocabularyImage';
import { WordClassTag } from '@/shared/components/WordClassTag';
import { isNewWord } from '@/shared/utils/isNewWord';
import { colors, dimensions, radius, spacing, typography } from '@/theme/tokens';

import type { Vocabulary } from '../types';

interface VocabularyListItemProps {
  vocabulary: Vocabulary;
  onPress: () => void;
  /** Search term to highlight (Search screen); empty for the plain list. */
  highlight?: string;
}

/** One row of the vocabulary list and the search results. */
export function VocabularyListItem({
  vocabulary,
  onPress,
  highlight = '',
}: VocabularyListItemProps) {
  const { t } = useTranslation();

  return (
    <List.Item
      onPress={onPress}
      style={styles.item}
      accessibilityRole="button"
      title={() => (
        <View style={styles.titleRow}>
          <HighlightedText text={vocabulary.word} query={highlight} style={styles.word} />
          {isNewWord(vocabulary) && <NewBadge />}
        </View>
      )}
      description={() => (
        <View style={styles.description}>
          {vocabulary.ipa !== null && (
            <HighlightedText text={vocabulary.ipa} query={highlight} style={styles.secondary} />
          )}
          {vocabulary.wordClass !== null && <WordClassTag wordClass={vocabulary.wordClass} />}
          <HighlightedText
            text={vocabulary.vietnameseMeaning}
            query={highlight}
            numberOfLines={2}
          />
          {highlight !== '' && (
            <HighlightedText
              text={vocabulary.englishMeaning}
              query={highlight}
              numberOfLines={2}
              style={styles.secondary}
            />
          )}
          <Text variant="bodySmall" style={styles.secondary}>
            {`${t('vocabulary.statisticsShort')}: ${String(vocabulary.correctCount)} / ${String(vocabulary.incorrectCount)}`}
          </Text>
        </View>
      )}
      left={() =>
        vocabulary.image !== null ? (
          <VocabularyImage
            uri={vocabulary.image}
            alt={t('vocabulary.image.alt', { word: vocabulary.word })}
            style={styles.thumbnail}
          />
        ) : null
      }
      right={(props) => <List.Icon {...props} icon="chevron-right" />}
    />
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.white, borderRadius: radius.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  word: { fontWeight: typography.fontWeight.semibold },
  description: { gap: spacing.xxs, marginTop: spacing.xxs },
  secondary: { color: colors.textSecondary },
  thumbnail: {
    width: dimensions.thumbnailSize,
    height: dimensions.thumbnailSize,
    alignSelf: 'center',
  },
});
