import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { BACKUP_UPLOAD } from '@/config/constants';
import { useInvalidateUserData } from '@/shared/hooks/useInvalidateUserData';
import { shareTextFile } from '@/shared/utils/shareTextFile';

import { exportBackup, importBackup } from '../api/backupApi';

/**
 * Downloads the backup, then opens the share sheet so the person chooses where it goes.
 * Resolves with the number of exported words (undefined when the server did not send it).
 */
export function useExportBackup() {
  const { t } = useTranslation();
  return useMutation({
    mutationFn: async () => {
      const backup = await exportBackup();
      await shareTextFile({
        text: backup.text,
        fileName: backup.fileName,
        mimeType: BACKUP_UPLOAD.mimeType,
        dialogTitle: t('backup.export.shareTitle'),
      });
      return backup.recordCount;
    },
  });
}

/** Uploads a backup; new words change every list, count and review group. */
export function useImportBackup() {
  const invalidateUserData = useInvalidateUserData();
  return useMutation({
    mutationFn: importBackup,
    onSuccess: () => invalidateUserData(),
  });
}
