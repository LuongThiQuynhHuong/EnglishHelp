import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { NewBadge } from '@/shared/components/NewBadge';
import { VocabularyImage } from '@/shared/components/VocabularyImage';
import { WordClassTag } from '@/shared/components/WordClassTag';
import { colors, dimensions, spacing } from '@/theme/tokens';

import type { ReviewQuestion } from '../types';

interface QuestionCardProps {
  question: ReviewQuestion;
  /** The answer input and actions, rendered under the clues. */
  children: ReactNode;
}

/**
 * One question: the clues (word class, Vietnamese meaning, English meaning, image) and the answer
 * area. The English word itself is not part of `ReviewQuestion`, so it cannot leak here.
 */
export function QuestionCard({ question, children }: QuestionCardProps) {
  const { t } = useTranslation();

  return (
    <Card>
      <Card.Content style={styles.content}>
        <View style={styles.tags}>
          {question.wordClass !== null && <WordClassTag wordClass={question.wordClass} />}
          {question.isNew && <NewBadge />}
        </View>
        <View style={styles.clue}>
          <Text variant="labelMedium" style={styles.label}>
            {t('vocabulary.fields.vietnameseMeaning')}
          </Text>
          <Text variant="headlineSmall">{question.vietnameseMeaning}</Text>
        </View>
        <View style={styles.clue}>
          <Text variant="labelMedium" style={styles.label}>
            {t('vocabulary.fields.englishMeaning')}
          </Text>
          <Text variant="bodyLarge">{question.englishMeaning}</Text>
        </View>
        {question.image !== null && (
          // Neutral description: describing the picture by its word would give the answer away.
          <VocabularyImage
            uri={question.image}
            alt={t('review.session.imageAlt')}
            style={styles.image}
          />
        )}
        {children}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  tags: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
  clue: { gap: spacing.xxs },
  label: { color: colors.textSecondary },
  image: { height: dimensions.reviewImageHeight },
});
