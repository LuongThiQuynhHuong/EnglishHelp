import { CheckCircleOutlined, CopyOutlined, WarningOutlined } from '@ant-design/icons';
import { Col, Collapse, List, Modal, Row, Statistic, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

import { colors, spacing } from '@/theme/tokens.ts';

import type { ImportReport } from '../api/backupApi.ts';

interface ImportResultModalProps {
  report: ImportReport | null;
  onClose: () => void;
}

/** Imported / duplicate / invalid counts, and the per-record issues in a collapsible list. */
export function ImportResultModal({ report, onClose }: ImportResultModalProps) {
  const { t } = useTranslation();
  const problems = report === null ? 0 : report.duplicates + report.invalid;

  return (
    <Modal
      open={report !== null}
      title={t('backup.import.resultTitle')}
      onCancel={onClose}
      onOk={onClose}
      cancelButtonProps={{ style: { display: 'none' } }}
      okText={t('backup.import.close')}
      destroyOnHidden
    >
      {report !== null && (
        <>
          <Row gutter={spacing.md}>
            <Col span={8}>
              <Statistic
                title={t('backup.import.imported')}
                value={report.imported}
                prefix={<CheckCircleOutlined aria-hidden style={{ color: colors.success }} />}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title={t('backup.import.duplicates')}
                value={report.duplicates}
                prefix={<CopyOutlined aria-hidden />}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title={t('backup.import.invalid')}
                value={report.invalid}
                prefix={<WarningOutlined aria-hidden style={{ color: colors.warning }} />}
              />
            </Col>
          </Row>
          {report.issues.length > 0 && (
            <Collapse
              style={{ marginTop: spacing.md }}
              items={[
                {
                  key: 'issues',
                  label: t('backup.import.issuesTitle', { count: problems }),
                  children: (
                    <>
                      <List
                        size="small"
                        dataSource={report.issues}
                        rowKey={(issue) => `${String(issue.index)}-${issue.reason}`}
                        renderItem={(issue) => (
                          <List.Item>
                            {t('backup.import.issueLine', {
                              // Users count records from 1.
                              number: issue.index + 1,
                              reason: t(`backup.issue.${issue.reason}`),
                            })}
                            {issue.field !== undefined && (
                              <Typography.Text type="secondary"> ({issue.field})</Typography.Text>
                            )}
                          </List.Item>
                        )}
                      />
                      {problems > report.issues.length && (
                        <Typography.Text type="secondary">
                          {t('backup.import.moreIssues', {
                            count: problems - report.issues.length,
                          })}
                        </Typography.Text>
                      )}
                    </>
                  ),
                },
              ]}
            />
          )}
        </>
      )}
    </Modal>
  );
}
