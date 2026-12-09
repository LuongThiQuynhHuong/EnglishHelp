import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, List, Portal, Text } from 'react-native-paper';

import { StatTile } from '@/shared/components/StatTile';
import { colors, dimensions, spacing } from '@/theme/tokens';

import type { ImportReport } from '../api/backupApi';

interface ImportResultDialogProps {
  report: ImportReport | null;
  onClose: () => void;
}

/** Imported / duplicate / invalid counts, and the per-record issues in an expandable list. */
export function ImportResultDialog({ report, onClose }: ImportResultDialogProps) {
  const { t } = useTranslation();
  const problems = report === null ? 0 : report.duplicates + report.invalid;

  return (
    <Portal>
      <Dialog visible={report !== null} onDismiss={onClose}>
        <Dialog.Title>{t('backup.import.resultTitle')}</Dialog.Title>
        {report !== null && (
          <Dialog.ScrollArea style={styles.scrollArea}>
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.stats}>
                <StatTile
                  label={t('backup.import.imported')}
                  value={String(report.imported)}
                  icon="check-circle"
                  iconColor={colors.success}
                />
                <StatTile
                  label={t('backup.import.duplicates')}
                  value={String(report.duplicates)}
                  icon="content-copy"
                />
                <StatTile
                  label={t('backup.import.invalid')}
                  value={String(report.invalid)}
                  icon="alert"
                  iconColor={colors.warning}
                />
              </View>
              {report.issues.length > 0 && (
                <List.Accordion title={t('backup.import.issuesTitle', { count: problems })}>
                  {report.issues.map((issue) => (
                    <List.Item
                      key={`${String(issue.index)}-${issue.reason}`}
                      titleNumberOfLines={0}
                      title={t('backup.import.issueLine', {
                        // People count records from 1.
                        number: issue.index + 1,
                        reason: t(`backup.issue.${issue.reason}`),
                      })}
                      description={issue.field}
                    />
                  ))}
                  {problems > report.issues.length && (
                    <Text variant="bodySmall" style={styles.more}>
                      {t('backup.import.moreIssues', { count: problems - report.issues.length })}
                    </Text>
                  )}
                </List.Accordion>
              )}
            </ScrollView>
          </Dialog.ScrollArea>
        )}
        <Dialog.Actions>
          <Button onPress={onClose}>{t('backup.import.close')}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  scrollArea: { maxHeight: dimensions.dialogMaxHeight, paddingHorizontal: 0 },
  content: { gap: spacing.md, padding: spacing.md },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  more: { color: colors.textSecondary, paddingHorizontal: spacing.md },
});
