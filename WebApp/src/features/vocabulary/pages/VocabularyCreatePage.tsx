import { useForm } from '@refinedev/antd';
import type { HttpError } from '@refinedev/core';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { VOCABULARY_RESOURCE, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { Page } from '@/shared/components/Page.tsx';

import { VocabularyForm } from '../components/VocabularyForm.tsx';
import { useVocabularyNotifications } from '../hooks/useVocabularyNotifications.ts';
import type { Vocabulary, VocabularyFormValues } from '../types.ts';

/**
 * Add a word. On success Refine redirects to the new word's detail page (resource `show` route).
 * Backend validation errors appear under the matching fields (Refine server-side validation).
 */
export function VocabularyCreatePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const notifications = useVocabularyNotifications();
  const { formProps, saveButtonProps } = useForm<Vocabulary, HttpError, VocabularyFormValues>({
    resource: VOCABULARY_RESOURCE,
    action: 'create',
    redirect: 'show',
    successNotification: notifications.success('created'),
    errorNotification: notifications.error,
  });

  return (
    <Page title={t('vocabulary.createTitle')}>
      <VocabularyForm
        formProps={formProps}
        saveButtonProps={saveButtonProps}
        onCancel={() => void navigate(VOCABULARY_ROUTES.list)}
      />
    </Page>
  );
}
