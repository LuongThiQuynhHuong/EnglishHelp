import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { useInvalidate, useNotification } from '@refinedev/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, Card, Flex, Typography, Upload } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BACKUP_UPLOAD, VOCABULARY_RESOURCE } from '@/config/constants.ts';
import { getErrorMessage } from '@/shared/api/errorMessages.ts';
import { QUERY_KEYS } from '@/shared/api/queryKeys.ts';
import { saveFile } from '@/shared/utils/saveFile.ts';
import { spacing } from '@/theme/tokens.ts';

import { exportBackup, importBackup, type ImportReport } from '../api/backupApi.ts';

import { ImportResultModal } from './ImportResultModal.tsx';

const BYTES_PER_MB = 1024 * 1024;

/**
 * JSON backup (WebApp/AI/Features/import-export.md). The WebApp never parses the file: the
 * backend validates and reports, so every client behaves the same.
 */
export function BackupCard() {
  const { t } = useTranslation();
  const { modal } = App.useApp();
  const { open } = useNotification();
  const queryClient = useQueryClient();
  const invalidate = useInvalidate();
  const [report, setReport] = useState<ImportReport | null>(null);

  const exporter = useMutation({
    mutationFn: exportBackup,
    onSuccess: ({ blob, fileName, recordCount }) => {
      saveFile(blob, fileName);
      open?.({
        type: 'success',
        message:
          recordCount === undefined
            ? t('backup.export.doneUnknownCount')
            : t('backup.export.done', { count: recordCount }),
      });
    },
    onError: (error) => {
      open?.({
        type: 'error',
        message: t('backup.export.failed'),
        description: getErrorMessage(error),
      });
    },
  });

  const importer = useMutation({
    mutationFn: importBackup,
    onSuccess: (result) => {
      setReport(result);
      // New words change every list, count and review group.
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.statisticsOverview });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reviewOptions });
      void invalidate({ resource: VOCABULARY_RESOURCE, invalidates: ['all'] });
    },
    onError: (error) => {
      modal.error({
        title: t('backup.import.failedTitle'),
        content: (
          <Flex vertical gap={spacing.xs}>
            <Typography.Text>{getErrorMessage(error)}</Typography.Text>
            <Typography.Text type="secondary">{t('backup.import.nothingChanged')}</Typography.Text>
          </Flex>
        ),
      });
    },
  });

  const confirmImport = (file: File) => {
    if (file.size > BACKUP_UPLOAD.maxBytes) {
      modal.error({
        title: t('backup.import.failedTitle'),
        content: t('backup.import.tooLarge', { maxMb: BACKUP_UPLOAD.maxBytes / BYTES_PER_MB }),
      });
      return;
    }
    modal.confirm({
      title: t('backup.import.confirmTitle', { fileName: file.name }),
      content: t('backup.import.confirmDescription'),
      okText: t('backup.import.confirmOk'),
      cancelText: t('common.cancel'),
      onOk: () => {
        importer.mutate(file);
      },
    });
  };

  return (
    <Card title={t('backup.title')}>
      <Flex vertical gap={spacing.lg}>
        <Flex vertical gap={spacing.xs} align="flex-start">
          <Typography.Text type="secondary">{t('backup.export.description')}</Typography.Text>
          <Button
            icon={<DownloadOutlined />}
            loading={exporter.isPending}
            onClick={() => {
              exporter.mutate();
            }}
          >
            {t('backup.export.button')}
          </Button>
        </Flex>
        <Flex vertical gap={spacing.xs} align="flex-start">
          <Typography.Text type="secondary">{t('backup.import.description')}</Typography.Text>
          <Upload
            accept={BACKUP_UPLOAD.accept}
            showUploadList={false}
            disabled={importer.isPending}
            // Never let antd upload by itself: confirm first, then send through our API client.
            beforeUpload={(file) => {
              confirmImport(file);
              return Upload.LIST_IGNORE;
            }}
          >
            <Button icon={<UploadOutlined />} loading={importer.isPending}>
              {importer.isPending ? t('backup.import.running') : t('backup.import.button')}
            </Button>
          </Upload>
        </Flex>
      </Flex>
      <ImportResultModal
        report={report}
        onClose={() => {
          setReport(null);
        }}
      />
    </Card>
  );
}
