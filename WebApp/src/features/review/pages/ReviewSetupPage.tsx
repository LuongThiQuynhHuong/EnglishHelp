import { PlayCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Flex, Select, Skeleton, Typography } from 'antd';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { VOCABULARY_ROUTES } from '@/config/constants.ts';
import { getErrorMessage } from '@/shared/api/errorMessages.ts';
import { QUERY_KEYS } from '@/shared/api/queryKeys.ts';
import { EmptyState } from '@/shared/components/EmptyState.tsx';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { Page } from '@/shared/components/Page.tsx';
import { formatDate } from '@/shared/utils/formatDate.ts';
import { spacing } from '@/theme/tokens.ts';

import { getReviewOptions } from '../api/reviewApi.ts';
import { ModePicker } from '../components/ModePicker.tsx';
import { QuantityPicker } from '../components/QuantityPicker.tsx';
import { useStartReview } from '../hooks/useStartReview.ts';
import { useReviewSession } from '../state/ReviewSessionContext.ts';
import {
  availableFor,
  defaultQuantity,
  firstAvailableMode,
  isValidQuantity,
  maxQuantity,
} from '../setupRules.ts';
import type { ReviewMode, ReviewOptions, SelectionRequest } from '../types.ts';

/** Review setup: load the options, then choose a mode and a group or quantity, then start. */
export function ReviewSetupPage() {
  const { t } = useTranslation();
  const { state, dispatch } = useReviewSession();
  // Checked once, at mount: arriving here means any previous session was left (confirmed in the
  // leave dialog) or finished, so drop it and /review/session cannot show it again. Later
  // changes must not reset: "Start" makes the session active while this page is still shown.
  const hadSessionOnArrival = useRef(state.status !== 'idle');
  useEffect(() => {
    if (hadSessionOnArrival.current) dispatch({ type: 'reset' });
  }, [dispatch]);
  const query = useQuery({
    queryKey: QUERY_KEYS.reviewOptions,
    queryFn: ({ signal }) => getReviewOptions(signal),
  });
  const title = t('navigation.review');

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

  const mode = firstAvailableMode(query.data);
  return (
    <Page title={title}>
      {mode === undefined ? (
        <EmptyState
          title={t('review.setup.empty.title')}
          description={t('review.setup.empty.description')}
          action={
            <Link to={VOCABULARY_ROUTES.create}>
              <Button type="primary" icon={<PlusOutlined />}>
                {t('vocabulary.empty.action')}
              </Button>
            </Link>
          }
        />
      ) : (
        <SetupForm
          options={query.data}
          initialMode={mode}
          onSelectionRejected={() => void query.refetch()}
        />
      )}
    </Page>
  );
}

interface SetupFormProps {
  options: ReviewOptions;
  initialMode: ReviewMode;
  /** The backend refused the selection (data changed meanwhile): reload the counts. */
  onSelectionRejected: () => void;
}

function SetupForm({ options, initialMode, onSelectionRejected }: SetupFormProps) {
  const { t, i18n } = useTranslation();
  const groupLabelId = useId();
  const start = useStartReview();
  const [mode, setMode] = useState<ReviewMode>(initialMode);
  const [groupIndex, setGroupIndex] = useState(1);
  const max = maxQuantity(mode === 'group' ? 0 : availableFor(options, mode));
  const [quantity, setQuantity] = useState<number | null>(defaultQuantity(max));

  const changeMode = (next: ReviewMode) => {
    setMode(next);
    if (next !== 'group') setQuantity(defaultQuantity(maxQuantity(availableFor(options, next))));
  };

  const request: SelectionRequest | undefined =
    mode === 'group'
      ? { mode, groupIndex }
      : isValidQuantity(quantity, max)
        ? { mode, quantity }
        : undefined;

  return (
    <Card>
      <Flex vertical gap={spacing.lg}>
        <ModePicker options={options} value={mode} onChange={changeMode} />

        {mode === 'group' ? (
          <Flex vertical gap={spacing.xs}>
            <Typography.Text strong id={groupLabelId}>
              {t('review.setup.groupLabel')}
            </Typography.Text>
            <Select
              aria-labelledby={groupLabelId}
              value={groupIndex}
              onChange={setGroupIndex}
              options={options.groups.map((group) => ({
                value: group.index,
                label: t('review.setup.group', {
                  index: group.index,
                  count: group.size,
                  from: formatDate(group.from, i18n.language),
                  to: formatDate(group.to, i18n.language),
                }),
              }))}
            />
          </Flex>
        ) : (
          <QuantityPicker value={quantity} max={max} onChange={setQuantity} />
        )}

        {start.isError && <Alert type="error" showIcon message={getErrorMessage(start.error)} />}

        <div>
          <Button
            type="primary"
            size="large"
            icon={<PlayCircleOutlined />}
            disabled={request === undefined}
            loading={start.isPending}
            onClick={() => {
              if (request !== undefined) start.mutate(request, { onError: onSelectionRejected });
            }}
          >
            {t('review.setup.start')}
          </Button>
        </div>
      </Flex>
    </Card>
  );
}
