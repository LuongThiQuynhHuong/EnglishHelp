import { useForm } from '@refinedev/antd';
import type { HttpError } from '@refinedev/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { VOCABULARY_RESOURCE, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { Page } from '@/shared/components/Page.tsx';

import { VocabularyForm } from '../components/VocabularyForm.tsx';
import { useFinishVocabularySave } from '../hooks/useFinishVocabularySave.ts';
import { useVocabularyNotifications } from '../hooks/useVocabularyNotifications.ts';
import type { ImageChange, Vocabulary, VocabularyFormValues } from '../types.ts';

/**
 * Add a word: POST the text, then (optionally) upload the image, then open the detail page
 * (see useFinishVocabularySave). Backend validation errors appear under the matching fields.
 */
export function VocabularyCreatePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const notifications = useVocabularyNotifications();
  const finishSave = useFinishVocabularySave();
  const [imageChange, setImageChange] = useState<ImageChange>({ type: 'keep' });

  const { formProps, saveButtonProps } = useForm<Vocabulary, HttpError, VocabularyFormValues>({
    resource: VOCABULARY_RESOURCE,
    action: 'create',
    // Navigation happens in finishSave, after the image step.
    redirect: false,
    successNotification: notifications.success('created'),
    errorNotification: notifications.error,
    onMutationSuccess: ({ data }) => void finishSave(data, imageChange),
  });

  return (
    <Page title={t('vocabulary.createTitle')}>
      <VocabularyForm
        formProps={formProps}
        saveButtonProps={saveButtonProps}
        onCancel={() => void navigate(VOCABULARY_ROUTES.list)}
        image={{ currentUrl: null, change: imageChange, onChange: setImageChange }}
      />
    </Page>
  );
}
