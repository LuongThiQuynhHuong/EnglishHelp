import { PlusOutlined } from '@ant-design/icons';
import { getDefaultSortOrder, useTable } from '@refinedev/antd';
import { Button, Flex, Table, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { DEFAULT_PAGE_SIZE, VOCABULARY_RESOURCE, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { EmptyState } from '@/shared/components/EmptyState.tsx';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { NewBadge } from '@/shared/components/NewBadge.tsx';
import { Page } from '@/shared/components/Page.tsx';
import { WordClassTag } from '@/shared/components/WordClassTag.tsx';
import { isNewWord } from '@/shared/utils/isNewWord.ts';
import { formatDate } from '@/shared/utils/formatDate.ts';
import { spacing } from '@/theme/tokens.ts';

import type { Vocabulary } from '../types.ts';

/**
 * Browse all words: server-side pagination and sorting through the data provider
 * (`page`, `pageSize`, `sortBy`, `sortOrder`). Table state is synced to the URL, so reload and
 * back/forward keep the page and sort. Searching lives on the Search page.
 */
export function VocabularyListPage() {
  const { t, i18n } = useTranslation();
  const { tableProps, tableQuery, sorters } = useTable<Vocabulary>({
    resource: VOCABULARY_RESOURCE,
    sorters: { initial: [{ field: 'createdAt', order: 'desc' }] },
    pagination: { pageSize: DEFAULT_PAGE_SIZE },
    errorNotification: false,
  });

  const addButton = (
    <Link to={VOCABULARY_ROUTES.create}>
      <Button type="primary" icon={<PlusOutlined />}>
        {t('vocabulary.addWord')}
      </Button>
    </Link>
  );

  const content = (() => {
    if (tableQuery.isError) {
      return (
        <ErrorState
          error={tableQuery.error}
          onRetry={() => void tableQuery.refetch()}
          retrying={tableQuery.isFetching}
        />
      );
    }
    if (tableQuery.isSuccess && tableQuery.data.total === 0) {
      return (
        <EmptyState
          title={t('vocabulary.empty.title')}
          description={t('vocabulary.empty.description')}
          action={
            <Link to={VOCABULARY_ROUTES.create}>
              <Button type="primary">{t('vocabulary.empty.action')}</Button>
            </Link>
          }
        />
      );
    }
    return (
      <Table<Vocabulary> {...tableProps} rowKey="id" scroll={{ x: true }}>
        <Table.Column<Vocabulary>
          dataIndex="word"
          title={t('vocabulary.fields.word')}
          sorter
          defaultSortOrder={getDefaultSortOrder('word', sorters)}
          render={(_, record) => (
            <Flex vertical>
              <Flex gap={spacing.xs} align="center" wrap>
                <Link to={VOCABULARY_ROUTES.show(record.id)}>
                  <Typography.Text strong>{record.word}</Typography.Text>
                </Link>
                {isNewWord(record) && <NewBadge />}
              </Flex>
              {record.ipa !== null && (
                <Typography.Text type="secondary">{record.ipa}</Typography.Text>
              )}
            </Flex>
          )}
        />
        <Table.Column<Vocabulary>
          dataIndex="wordClass"
          title={t('vocabulary.fields.wordClass')}
          responsive={['sm']}
          render={(_, record) =>
            record.wordClass !== null && <WordClassTag wordClass={record.wordClass} />
          }
        />
        <Table.Column<Vocabulary>
          dataIndex="vietnameseMeaning"
          title={t('vocabulary.fields.vietnameseMeaning')}
          ellipsis
        />
        <Table.Column<Vocabulary>
          dataIndex="incorrectCount"
          title={t('vocabulary.statisticsShort')}
          sorter
          defaultSortOrder={getDefaultSortOrder('incorrectCount', sorters)}
          responsive={['sm']}
          render={(_, record) =>
            `${String(record.correctCount)} / ${String(record.incorrectCount)}`
          }
        />
        <Table.Column<Vocabulary>
          dataIndex="createdAt"
          title={t('vocabulary.fields.createdAt')}
          sorter
          defaultSortOrder={getDefaultSortOrder('createdAt', sorters)}
          responsive={['md']}
          render={(value: string) => formatDate(value, i18n.language)}
        />
      </Table>
    );
  })();

  return (
    <Page title={t('navigation.vocabulary')} extra={addButton}>
      {content}
    </Page>
  );
}
