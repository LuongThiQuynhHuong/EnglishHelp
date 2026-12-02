import { useForm } from '@refinedev/antd';
import type { HttpError } from '@refinedev/core';
import { Skeleton } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { VOCABULARY_RESOURCE, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { Page } from '@/shared/components/Page.tsx';

import { VocabularyForm } from '../components/VocabularyForm.tsx';
import { useFinishVocabularySave } from '../hooks/useFinishVocabularySave.ts';
import { useVocabularyNotifications } from '../hooks/useVocabularyNotifications.ts';
import type { ImageChange, Vocabulary, VocabularyFormValues } from '../types.ts';

/**
 * Edit a word: PATCH the text, then apply the image change (replace / remove), then open the
 * detail page. Counters are not editable.
 */
export function VocabularyEditPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const notifications = useVocabularyNotifications();
  const finishSave = useFinishVocabularySave();
  const [imageChange, setImageChange] = useState<ImageChange>({ type: 'keep' });

  const { formProps, saveButtonProps, query } = useForm<
    Vocabulary,
    HttpError,
    VocabularyFormValues
  >({
    resource: VOCABULARY_RESOURCE,
    action: 'edit',
    id,
    redirect: false,
    successNotification: notifications.success('updated'),
    errorNotification: notifications.error,
    onMutationSuccess: ({ data }) => void finishSave(data, imageChange),
  });

  const vocabulary = query?.data?.data;
  const title =
    vocabulary === undefined
      ? t('common.edit')
      : t('vocabulary.editTitle', { word: vocabulary.word });

  if (query?.isError) {
    return (
      <Page title={t('common.edit')}>
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      </Page>
    );
  }

  return (
    <Page title={title}>
      {query?.isLoading ? (
        <Skeleton active />
      ) : (
        <VocabularyForm
          formProps={formProps}
          saveButtonProps={saveButtonProps}
          onCancel={() => void navigate(VOCABULARY_ROUTES.show(id))}
          image={{
            currentUrl: vocabulary?.image ?? null,
            change: imageChange,
            onChange: setImageChange,
          }}
        />
      )}
    </Page>
  );
}
