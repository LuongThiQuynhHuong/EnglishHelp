import { useForm } from '@refinedev/antd';
import type { HttpError } from '@refinedev/core';
import { Skeleton } from 'antd';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { VOCABULARY_RESOURCE, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { Page } from '@/shared/components/Page.tsx';

import { VocabularyForm } from '../components/VocabularyForm.tsx';
import { useVocabularyNotifications } from '../hooks/useVocabularyNotifications.ts';
import type { Vocabulary, VocabularyFormValues } from '../types.ts';

/** Edit a word's text. Only changed fields matter to the API (PATCH); counters are not editable. */
export function VocabularyEditPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const notifications = useVocabularyNotifications();
  const { formProps, saveButtonProps, query } = useForm<
    Vocabulary,
    HttpError,
    VocabularyFormValues
  >({
    resource: VOCABULARY_RESOURCE,
    action: 'edit',
    id,
    redirect: 'show',
    successNotification: notifications.success('updated'),
    errorNotification: notifications.error,
  });

  const word = query?.data?.data.word;
  const title = word === undefined ? t('common.edit') : t('vocabulary.editTitle', { word });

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
        />
      )}
    </Page>
  );
}
