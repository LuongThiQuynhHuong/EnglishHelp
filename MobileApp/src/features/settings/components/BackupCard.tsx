import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Dialog, Portal, Text } from 'react-native-paper';

import { BACKUP_UPLOAD, BYTES_PER_MB } from '@/config/constants';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { getErrorMessage } from '@/shared/api/errorMessages';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { SharingUnavailableError } from '@/shared/utils/shareTextFile';
import { colors, spacing } from '@/theme/tokens';

import type { BackupFile, ImportReport } from '../api/backupApi';
import { useExportBackup, useImportBackup } from '../hooks/useBackup';

import { ImportResultDialog } from './ImportResultDialog';

/** Translated text of the "could not be imported" dialog. */
interface ImportFailure {
  message: string;
  /** Set when the upload was attempted: the backend changed nothing (it imports all or none). */
  hint?: string;
}

/**
 * JSON backup (MobileApp/AI/Features/import-export.md). The app never parses the file: the
 * backend validates and reports, so every client behaves the same.
 */
export function BackupCard() {
  const { t } = useTranslation();
  const showSnackbar = useSnackbar();
  const exporter = useExportBackup();
  const importer = useImportBackup();
  const [pendingFile, setPendingFile] = useState<BackupFile | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [failure, setFailure] = useState<ImportFailure | null>(null);

  const startExport = () => {
    exporter.mutate(undefined, {
      onSuccess: (recordCount) => {
        showSnackbar(
          recordCount === undefined
            ? t('backup.export.doneUnknownCount')
            : t('backup.export.done', { count: recordCount }),
        );
      },
      onError: (error) => {
        showSnackbar(
          error instanceof SharingUnavailableError
            ? t('backup.export.shareUnavailable')
            : `${t('backup.export.failed')} ${getErrorMessage(error)}`,
          'error',
        );
      },
    });
  };

  const pickFile = async () => {
    let result: DocumentPicker.DocumentPickerResult;
    try {
      // A cache copy gives the upload a readable `file://` URI whatever app provided the file.
      result = await DocumentPicker.getDocumentAsync({
        type: BACKUP_UPLOAD.pickerTypes,
        copyToCacheDirectory: true,
      });
    } catch {
      setFailure({ message: t('backup.import.pickFailed') });
      return;
    }
    const [asset] = result.assets ?? [];
    if (result.canceled || asset === undefined) return;
    if (asset.size !== undefined && asset.size > BACKUP_UPLOAD.maxBytes) {
      setFailure({
        message: t('backup.import.tooLarge', { maxMb: BACKUP_UPLOAD.maxBytes / BYTES_PER_MB }),
      });
      return;
    }
    setPendingFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType });
  };

  const startImport = (file: BackupFile) => {
    setPendingFile(null);
    importer.mutate(file, {
      onSuccess: setReport,
      onError: (error) => {
        setFailure({ message: getErrorMessage(error), hint: t('backup.import.nothingChanged') });
      },
    });
  };

  return (
    <Card>
      <Card.Title title={t('backup.title')} titleVariant="titleMedium" />
      <Card.Content style={styles.content}>
        <View style={styles.section}>
          <Text variant="bodyMedium" style={styles.description}>
            {t('backup.export.description')}
          </Text>
          <Button
            mode="outlined"
            icon="download"
            loading={exporter.isPending}
            disabled={exporter.isPending}
            onPress={startExport}
            style={styles.button}
          >
            {t('backup.export.button')}
          </Button>
        </View>
        <View style={styles.section}>
          <Text variant="bodyMedium" style={styles.description}>
            {t('backup.import.description')}
          </Text>
          <Button
            mode="outlined"
            icon="upload"
            loading={importer.isPending}
            disabled={importer.isPending}
            onPress={() => void pickFile()}
            style={styles.button}
          >
            {importer.isPending ? t('backup.import.running') : t('backup.import.button')}
          </Button>
        </View>
      </Card.Content>

      <ConfirmDialog
        visible={pendingFile !== null}
        title={t('backup.import.confirmTitle', { fileName: pendingFile?.name ?? '' })}
        description={t('backup.import.confirmDescription')}
        confirmLabel={t('backup.import.confirmOk')}
        onConfirm={() => {
          if (pendingFile !== null) startImport(pendingFile);
        }}
        onDismiss={() => {
          setPendingFile(null);
        }}
      />
      <Portal>
        <Dialog
          visible={failure !== null}
          onDismiss={() => {
            setFailure(null);
          }}
        >
          <Dialog.Title>{t('backup.import.failedTitle')}</Dialog.Title>
          <Dialog.Content style={styles.content}>
            <Text variant="bodyMedium">{failure?.message}</Text>
            {failure?.hint !== undefined && (
              <Text variant="bodyMedium" style={styles.description}>
                {failure.hint}
              </Text>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => {
                setFailure(null);
              }}
            >
              {t('backup.import.close')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <ImportResultDialog
        report={report}
        onClose={() => {
          setReport(null);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  section: { gap: spacing.xs },
  description: { color: colors.textSecondary },
  button: { alignSelf: 'flex-start' },
});
