import { Descriptions, Flex } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { NewBadge } from '@/shared/components/NewBadge.tsx';
import { VocabularyImage } from '@/shared/components/VocabularyImage.tsx';
import { WordClassTag } from '@/shared/components/WordClassTag.tsx';
import { spacing, typography } from '@/theme/tokens.ts';

import type { ReviewQuestion } from '../types.ts';

interface QuestionCardProps {
  question: ReviewQuestion;
  /** The answer input and actions, rendered under the clues. */
  children: ReactNode;
}

/**
 * One question: the clues (word class, Vietnamese meaning, English meaning, image) and the
 * answer area.
 * The English word itself is not part of `ReviewQuestion`, so it cannot leak here.
 */
export function QuestionCard({ question, children }: QuestionCardProps) {
  const { t } = useTranslation();

  return (
    <Flex vertical gap={spacing.md}>
      {question.isNew && (
        <div>
          <NewBadge />
        </div>
      )}
      <Descriptions column={1} layout="vertical" colon={false}>
        {question.wordClass !== null && (
          <Descriptions.Item label={t('vocabulary.fields.wordClass')}>
            <WordClassTag wordClass={question.wordClass} />
          </Descriptions.Item>
        )}
        <Descriptions.Item label={t('vocabulary.fields.vietnameseMeaning')}>
          <span style={{ fontSize: typography.fontSize.xl }}>{question.vietnameseMeaning}</span>
        </Descriptions.Item>
        <Descriptions.Item label={t('vocabulary.fields.englishMeaning')}>
          {question.englishMeaning}
        </Descriptions.Item>
      </Descriptions>
      {question.image !== null && (
        // Neutral alt text: describing the picture by its word would give the answer away.
        <VocabularyImage src={question.image} alt={t('review.session.imageAlt')} />
      )}
      {children}
    </Flex>
  );
}
