import { useList } from '@refinedev/core';
import { Flex, Input, List, Typography } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';

import {
  DEFAULT_PAGE_SIZE,
  SEARCH_DEBOUNCE_MS,
  SEARCH_QUERY_MAX_LENGTH,
  VOCABULARY_RESOURCE,
  VOCABULARY_ROUTES,
} from '@/config/constants.ts';
import type { Vocabulary } from '@/features/vocabulary/types.ts';
import { EmptyState } from '@/shared/components/EmptyState.tsx';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { HighlightedText } from '@/shared/components/HighlightedText.tsx';
import { NewBadge } from '@/shared/components/NewBadge.tsx';
import { Page } from '@/shared/components/Page.tsx';
import { WordClassTag } from '@/shared/components/WordClassTag.tsx';
import { isNewWord } from '@/shared/utils/isNewWord.ts';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue.ts';
import { spacing } from '@/theme/tokens.ts';

const QUERY_PARAM = 'q';

/**
 * Search by English word, Vietnamese meaning, English meaning, IPA or word class (one input, case-insensitive,
 * done by the backend). The term lives in the URL (?q=…) so reload and back/forward work; input
 * is debounced so typing sends one request.
 */
export function SearchPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [input, setInput] = useState(() => searchParams.get(QUERY_PARAM) ?? '');
  const term = useDebouncedValue(input.trim(), SEARCH_DEBOUNCE_MS);

  // Write the settled term to the URL (replace: typing must not flood the history). The ref
  // guard matters: React Router gives `setSearchParams` a new identity after every URL change,
  // so without it this effect would re-run and rewrite the URL in a loop. Returning to this page
  // (e.g. Back from a word) remounts it and re-reads ?q=… above.
  const lastWrittenTerm = useRef(term);
  useEffect(() => {
    if (term === lastWrittenTerm.current) return;
    lastWrittenTerm.current = term;
    setSearchParams(term === '' ? {} : { [QUERY_PARAM]: term }, { replace: true });
  }, [term, setSearchParams]);

  // The page belongs to a term: a new term starts again at page 1 (derived, no effect needed).
  const [pageState, setPageState] = useState({ term, page: 1 });
  const page = pageState.term === term ? pageState.page : 1;
  const setPage = (nextPage: number) => {
    setPageState({ term, page: nextPage });
  };

  const { query, result } = useList<Vocabulary>({
    resource: VOCABULARY_RESOURCE,
    filters: [{ field: 'q', operator: 'contains', value: term }],
    sorters: [{ field: 'word', order: 'asc' }],
    pagination: { currentPage: page, pageSize: DEFAULT_PAGE_SIZE },
    queryOptions: { enabled: term !== '' },
    errorNotification: false,
  });

  const total = result.total ?? 0;

  const content = (() => {
    if (term === '') {
      return (
        <EmptyState title={t('search.prompt.title')} description={t('search.prompt.description')} />
      );
    }
    if (query.isError) {
      return (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      );
    }
    if (query.isSuccess && total === 0) {
      return (
        <EmptyState
          title={t('search.noResults.title', { query: term })}
          description={t('search.noResults.description')}
        />
      );
    }
    return (
      <List<Vocabulary>
        loading={query.isFetching}
        header={
          query.isSuccess && (
            <Typography.Text type="secondary">
              {t('search.results', { count: total })}
            </Typography.Text>
          )
        }
        dataSource={result.data}
        rowKey="id"
        pagination={
          total > DEFAULT_PAGE_SIZE && {
            current: page,
            pageSize: DEFAULT_PAGE_SIZE,
            total,
            onChange: setPage,
            showSizeChanger: false,
          }
        }
        renderItem={(item) => (
          <List.Item>
            <List.Item.Meta
              title={
                <Flex gap={spacing.xs} align="center" wrap>
                  <Link to={VOCABULARY_ROUTES.show(item.id)}>
                    <HighlightedText text={item.word} query={term} />
                  </Link>
                  {isNewWord(item) && <NewBadge />}
                  {item.wordClass !== null && <WordClassTag wordClass={item.wordClass} />}
                </Flex>
              }
              description={
                <Flex vertical gap={spacing.xxs}>
                  {item.ipa !== null && (
                    <span>
                      <HighlightedText text={item.ipa} query={term} />
                    </span>
                  )}
                  <span>
                    <HighlightedText text={item.vietnameseMeaning} query={term} />
                  </span>
                  <span>
                    <HighlightedText text={item.englishMeaning} query={term} />
                  </span>
                </Flex>
              }
            />
          </List.Item>
        )}
      />
    );
  })();

  return (
    <Page title={t('navigation.search')}>
      <Flex vertical gap={spacing.lg}>
        <Input.Search
          aria-label={t('search.label')}
          placeholder={t('search.placeholder')}
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
          }}
          maxLength={SEARCH_QUERY_MAX_LENGTH}
          allowClear
          autoFocus
          size="large"
        />
        {content}
      </Flex>
    </Page>
  );
}
