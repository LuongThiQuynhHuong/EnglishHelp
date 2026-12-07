import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  MinusCircleOutlined,
  RedoOutlined,
} from '@ant-design/icons';
import { Alert, Button, Card, Col, Flex, List, Row, Statistic, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';

import { REVIEW_ROUTES, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { getErrorMessage } from '@/shared/api/errorMessages.ts';
import { Page } from '@/shared/components/Page.tsx';
import { WordClassTag } from '@/shared/components/WordClassTag.tsx';
import { colors, spacing } from '@/theme/tokens.ts';

import { useStartReview } from '../hooks/useStartReview.ts';
import { useReviewSession } from '../state/ReviewSessionContext.ts';
import type { ReviewResult, ReviewResultItem, SelectionRequest } from '../types.ts';

/** /review/results: the backend's authoritative result of the session just submitted. */
export function ReviewResultsPage() {
  const { state } = useReviewSession();

  if (state.status === 'completed') {
    return <ResultsView result={state.result} request={state.request} />;
  }
  // "Review again" just started a new session; otherwise there is no result to show.
  return (
    <Navigate
      to={state.status === 'active' ? REVIEW_ROUTES.session : REVIEW_ROUTES.setup}
      replace
    />
  );
}

function ResultsView({ result, request }: { result: ReviewResult; request: SelectionRequest }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { dispatch } = useReviewSession();
  const start = useStartReview();

  const incorrect = result.items.filter((item) => item.status === 'incorrect');
  const skipped = result.items.filter((item) => item.status === 'skipped');
  const removed = result.removedVocabularyIds.length;

  return (
    <Page title={t('review.results.title')}>
      <Flex vertical gap={spacing.lg}>
        <Card>
          <Row gutter={[spacing.md, spacing.md]}>
            <Col xs={12} md={6}>
              <Statistic title={t('review.results.total')} value={result.totalQuestions} />
            </Col>
            <Col xs={12} md={6}>
              <Statistic
                title={t('review.results.correct')}
                value={result.correctCount}
                prefix={<CheckCircleOutlined aria-hidden style={{ color: colors.success }} />}
              />
            </Col>
            <Col xs={12} md={6}>
              <Statistic
                title={t('review.results.incorrect')}
                value={result.incorrectCount}
                prefix={<CloseCircleOutlined aria-hidden style={{ color: colors.error }} />}
              />
            </Col>
            <Col xs={12} md={6}>
              <Statistic
                title={t('review.results.skipped')}
                value={result.skippedCount}
                prefix={<MinusCircleOutlined aria-hidden />}
              />
            </Col>
            <Col xs={24}>
              <Statistic
                title={t('review.results.score')}
                value={result.percentage}
                precision={1}
                suffix="%"
              />
            </Col>
          </Row>
        </Card>

        {removed > 0 && (
          <Alert type="info" showIcon message={t('review.results.removed', { count: removed })} />
        )}

        {incorrect.length === 0 && skipped.length === 0 && result.totalQuestions > 0 && (
          <Alert type="success" showIcon message={t('review.results.allCorrect')} />
        )}

        {incorrect.length > 0 && (
          <ResultList title={t('review.results.incorrectTitle')} items={incorrect} />
        )}
        {skipped.length > 0 && (
          <ResultList title={t('review.results.skippedTitle')} items={skipped} />
        )}

        {start.isError && <Alert type="error" showIcon message={getErrorMessage(start.error)} />}

        <Flex wrap gap={spacing.xs}>
          <Button
            type="primary"
            icon={<RedoOutlined />}
            loading={start.isPending}
            onClick={() => {
              start.mutate(request);
            }}
          >
            {t('review.results.reviewAgain')}
          </Button>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => {
              dispatch({ type: 'reset' });
              void navigate(REVIEW_ROUTES.setup);
            }}
          >
            {t('review.results.backToSetup')}
          </Button>
        </Flex>
      </Flex>
    </Page>
  );
}

/** Incorrect or skipped items: the correct word (linked to its detail page) and the clues. */
function ResultList({ title, items }: { title: string; items: ReviewResultItem[] }) {
  const { t } = useTranslation();

  return (
    <Card title={title}>
      <List
        dataSource={items}
        rowKey={(item) => item.vocabularyId}
        renderItem={(item) => (
          <List.Item>
            <List.Item.Meta
              avatar={
                item.status === 'incorrect' ? (
                  <CloseCircleOutlined
                    aria-label={t('review.status.incorrect')}
                    style={{ color: colors.error }}
                  />
                ) : (
                  <MinusCircleOutlined aria-label={t('review.status.skipped')} />
                )
              }
              title={
                <Flex gap={spacing.xs} align="center" wrap>
                  <Link to={VOCABULARY_ROUTES.show(item.vocabularyId)}>{item.word}</Link>
                  {item.wordClass !== null && <WordClassTag wordClass={item.wordClass} />}
                </Flex>
              }
              description={
                <Flex vertical>
                  {item.ipa !== null && (
                    <Typography.Text type="secondary">{item.ipa}</Typography.Text>
                  )}
                  {item.submittedAnswer !== null && (
                    <Typography.Text>
                      {t('review.results.yourAnswer', { answer: item.submittedAnswer })}
                    </Typography.Text>
                  )}
                  <Typography.Text type="secondary">{item.vietnameseMeaning}</Typography.Text>
                  <Typography.Text type="secondary">{item.englishMeaning}</Typography.Text>
                </Flex>
              }
            />
          </List.Item>
        )}
      />
    </Card>
  );
}
