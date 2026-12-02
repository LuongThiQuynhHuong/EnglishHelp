import { PlayCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, Col, Flex, List, Row, Skeleton, Statistic, Typography } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { QUICK_START_QUANTITY, REVIEW_ROUTES, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { toStartState } from '@/features/review/startRequest.ts';
import { QUERY_KEYS } from '@/shared/api/queryKeys.ts';
import { EmptyState } from '@/shared/components/EmptyState.tsx';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { Page } from '@/shared/components/Page.tsx';
import { formatDate } from '@/shared/utils/formatDate.ts';
import { spacing } from '@/theme/tokens.ts';

import { getStatisticsOverview, type StatisticsOverview } from '../api/statisticsApi.ts';

/** Home dashboard (WebApp/AI/Features/home.md): totals, two short word lists, Quick Start. */
export function HomePage() {
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: QUERY_KEYS.statisticsOverview,
    queryFn: ({ signal }) => getStatisticsOverview(signal),
  });
  const title = t('navigation.home');

  if (query.isError) {
    return (
      <Page title={title}>
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      </Page>
    );
  }

  if (query.data === undefined) {
    return (
      <Page title={title}>
        <Skeleton active />
      </Page>
    );
  }

  return (
    <Page title={title}>
      {query.data.totalWords === 0 ? (
        <Flex vertical gap={spacing.lg}>
          <Card>
            <EmptyState
              title={t('vocabulary.empty.title')}
              description={t('vocabulary.empty.description')}
              action={
                <Link to={VOCABULARY_ROUTES.create}>
                  <Button type="primary" icon={<PlusOutlined />}>
                    {t('vocabulary.empty.action')}
                  </Button>
                </Link>
              }
            />
          </Card>
          <QuickStartCard totalWords={0} />
        </Flex>
      ) : (
        <Dashboard overview={query.data} />
      )}
    </Page>
  );
}

function Dashboard({ overview }: { overview: StatisticsOverview }) {
  const { t, i18n } = useTranslation();

  return (
    <Flex vertical gap={spacing.lg}>
      <Row gutter={[spacing.md, spacing.md]}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic title={t('home.totals.total')} value={overview.totalWords} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic title={t('home.totals.reviewed')} value={overview.reviewedWords} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic title={t('home.totals.unreviewed')} value={overview.unreviewedWords} />
          </Card>
        </Col>
      </Row>

      <QuickStartCard totalWords={overview.totalWords} />

      <Row gutter={[spacing.md, spacing.md]}>
        <Col xs={24} md={12}>
          <WordListCard
            title={t('home.mostMistaken.title')}
            emptyText={t('home.mostMistaken.empty')}
            items={overview.mostMistaken.map((item) => ({
              id: item.id,
              word: item.word,
              detail: t('home.mostMistaken.mistakes', { count: item.incorrectCount }),
            }))}
          />
        </Col>
        <Col xs={24} md={12}>
          <WordListCard
            title={t('home.recentlyAdded.title')}
            emptyText={t('vocabulary.empty.title')}
            items={overview.recentlyAdded.map((item) => ({
              id: item.id,
              word: item.word,
              detail: formatDate(item.createdAt, i18n.language),
            }))}
          />
        </Col>
      </Row>
    </Flex>
  );
}

/**
 * Starts a random session straight away: the session page receives the request in router state
 * and starts it (features/review/startRequest.ts), skipping the setup page.
 */
function QuickStartCard({ totalWords }: { totalWords: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const quantity = Math.min(QUICK_START_QUANTITY, totalWords);
  const disabled = quantity === 0;

  return (
    <Card title={t('home.quickStart.title')}>
      <Flex vertical gap={spacing.sm} align="flex-start">
        <Typography.Text type="secondary">
          {disabled
            ? t('home.quickStart.disabledHint')
            : t('home.quickStart.description', { count: quantity })}
        </Typography.Text>
        <Button
          type="primary"
          size="large"
          icon={<PlayCircleOutlined />}
          disabled={disabled}
          onClick={() => {
            void navigate(REVIEW_ROUTES.session, {
              state: toStartState({ mode: 'random', quantity }),
            });
          }}
        >
          {t('home.quickStart.button')}
        </Button>
      </Flex>
    </Card>
  );
}

interface WordListItem {
  id: string;
  word: string;
  detail: ReactNode;
}

function WordListCard({
  title,
  emptyText,
  items,
}: {
  title: string;
  emptyText: string;
  items: WordListItem[];
}) {
  return (
    <Card title={title}>
      {items.length === 0 ? (
        <Typography.Text type="secondary">{emptyText}</Typography.Text>
      ) : (
        <List
          dataSource={items}
          rowKey={(item) => item.id}
          renderItem={(item) => (
            <List.Item extra={<Typography.Text type="secondary">{item.detail}</Typography.Text>}>
              <Link to={VOCABULARY_ROUTES.show(item.id)}>{item.word}</Link>
            </List.Item>
          )}
        />
      )}
    </Card>
  );
}
