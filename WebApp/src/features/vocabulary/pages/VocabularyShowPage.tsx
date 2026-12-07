import { ArrowLeftOutlined, EditOutlined } from '@ant-design/icons';
import { useDelete, useShow } from '@refinedev/core';
import { Button, Card, Descriptions, Flex, Skeleton } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';

import { VOCABULARY_RESOURCE, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { DictionaryLinkButtons } from '@/features/dictionary/DictionaryLinkButtons.tsx';
import { ConfirmDelete } from '@/shared/components/ConfirmDelete.tsx';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { NewBadge } from '@/shared/components/NewBadge.tsx';
import { Page } from '@/shared/components/Page.tsx';
import { VocabularyImage } from '@/shared/components/VocabularyImage.tsx';
import { WordClassTag } from '@/shared/components/WordClassTag.tsx';
import { isNewWord } from '@/shared/utils/isNewWord.ts';
import { formatDate, formatDateTime } from '@/shared/utils/formatDate.ts';
import { spacing } from '@/theme/tokens.ts';

import { useVocabularyNotifications } from '../hooks/useVocabularyNotifications.ts';
import type { Vocabulary } from '../types.ts';

/**
 * Word detail: image, all fields, date added, review statistics, dictionary links;
 * actions Edit and Delete (confirmed).
 */
export function VocabularyShowPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const notifications = useVocabularyNotifications();
  const { query, result: vocabulary } = useShow<Vocabulary>({
    resource: VOCABULARY_RESOURCE,
    id,
    // The page shows its own ErrorState; a toast on top would be noise.
    errorNotification: false,
  });
  const { mutate: deleteVocabulary, mutation: deletion } = useDelete<Vocabulary>();

  const backLink = (
    <Link to={VOCABULARY_ROUTES.list}>
      <ArrowLeftOutlined /> {t('vocabulary.backToList')}
    </Link>
  );

  if (query.isError) {
    return (
      <Page title={t('navigation.vocabulary')} extra={backLink}>
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      </Page>
    );
  }

  if (vocabulary === undefined) {
    return (
      <Page title={t('common.loading')}>
        <Skeleton active />
      </Page>
    );
  }

  const handleDelete = () => {
    deleteVocabulary(
      {
        resource: VOCABULARY_RESOURCE,
        id: vocabulary.id,
        successNotification: () => notifications.success('deleted')({ data: vocabulary }),
        errorNotification: notifications.error,
      },
      { onSuccess: () => void navigate(VOCABULARY_ROUTES.list) },
    );
  };

  return (
    <Page
      title={vocabulary.word}
      extra={
        <Flex gap={spacing.xs} wrap>
          <Link to={VOCABULARY_ROUTES.edit(vocabulary.id)}>
            <Button icon={<EditOutlined />}>{t('common.edit')}</Button>
          </Link>
          <ConfirmDelete
            title={t('vocabulary.deleteConfirm.title', { word: vocabulary.word })}
            description={t('vocabulary.deleteConfirm.description')}
            onConfirm={handleDelete}
            loading={deletion.isPending}
          />
        </Flex>
      }
    >
      <Flex vertical gap={spacing.lg}>
        {backLink}
        <Card>
          {vocabulary.image !== null && (
            <div style={{ marginBottom: spacing.md }}>
              <VocabularyImage
                src={vocabulary.image}
                alt={t('vocabulary.image.alt', { word: vocabulary.word })}
              />
            </div>
          )}
          <Descriptions column={1} layout="vertical" colon={false}>
            {vocabulary.wordClass !== null && (
              <Descriptions.Item label={t('vocabulary.fields.wordClass')}>
                <WordClassTag wordClass={vocabulary.wordClass} />
              </Descriptions.Item>
            )}
            {vocabulary.ipa !== null && (
              <Descriptions.Item label={t('vocabulary.fields.ipa')}>
                {vocabulary.ipa}
              </Descriptions.Item>
            )}
            <Descriptions.Item label={t('vocabulary.fields.vietnameseMeaning')}>
              {vocabulary.vietnameseMeaning}
            </Descriptions.Item>
            <Descriptions.Item label={t('vocabulary.fields.englishMeaning')}>
              {vocabulary.englishMeaning}
            </Descriptions.Item>
            <Descriptions.Item label={t('vocabulary.fields.createdAt')}>
              {formatDate(vocabulary.createdAt, i18n.language)}
            </Descriptions.Item>
          </Descriptions>
        </Card>
        <Card title={t('vocabulary.statistics')} extra={isNewWord(vocabulary) && <NewBadge />}>
          <Descriptions column={{ xs: 1, sm: 2, md: 4 }} layout="vertical" colon={false}>
            <Descriptions.Item label={t('vocabulary.fields.reviewCount')}>
              {vocabulary.reviewCount}
            </Descriptions.Item>
            <Descriptions.Item label={t('vocabulary.fields.correctCount')}>
              {vocabulary.correctCount}
            </Descriptions.Item>
            <Descriptions.Item label={t('vocabulary.fields.incorrectCount')}>
              {vocabulary.incorrectCount}
            </Descriptions.Item>
            <Descriptions.Item label={t('vocabulary.fields.lastReviewedAt')}>
              {vocabulary.lastReviewedAt === null
                ? t('vocabulary.neverReviewed')
                : formatDateTime(vocabulary.lastReviewedAt, i18n.language)}
            </Descriptions.Item>
          </Descriptions>
        </Card>
        <Card title={t('dictionary.title')}>
          <DictionaryLinkButtons word={vocabulary.word} />
        </Card>
      </Flex>
    </Page>
  );
}
