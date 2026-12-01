import type { HttpError, OpenNotificationParams } from '@refinedev/core';
import { useTranslation } from 'react-i18next';

type NotificationKey = 'created' | 'updated' | 'deleted';

/**
 * Notification builders for Refine mutations on words. Refine's defaults would say "Successfully
 * created vocabularies"; these name the word instead. Error messages are already translated by
 * the data provider.
 */
export function useVocabularyNotifications() {
  const { t } = useTranslation();

  return {
    success:
      (key: NotificationKey) =>
      (data?: { data?: { word?: string } }): OpenNotificationParams => ({
        type: 'success',
        message: t(`vocabulary.notifications.${key}`, { word: data?.data?.word ?? '' }),
      }),
    error: (error?: HttpError): OpenNotificationParams => ({
      type: 'error',
      message: error?.message ?? t('errors.UNKNOWN'),
    }),
  };
}
