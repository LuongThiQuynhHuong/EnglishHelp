import { ReloadOutlined } from '@ant-design/icons';
import { Button, Result } from 'antd';
import { useTranslation } from 'react-i18next';

import { getErrorMessage } from '@/shared/api/errorMessages.ts';

interface ErrorStateProps {
  /** The failure to explain (ApiError, Refine HttpError, or anything else). */
  error: unknown;
  /** Re-runs the failed request. Omit when retrying cannot help. */
  onRetry?: () => void;
  retrying?: boolean;
  /** Optional translated headline; defaults to the error message itself. */
  title?: string;
}

/**
 * Localized error + Retry for any data view (WebApp/AI/Rules/ui-theme.md). Never falls back to
 * other data: the user sees what failed and can try again once the backend is back.
 */
export function ErrorState({ error, onRetry, retrying = false, title }: ErrorStateProps) {
  const { t } = useTranslation();
  const message = describe(error);

  return (
    <Result
      status="warning"
      title={title ?? message}
      subTitle={title === undefined ? undefined : message}
      extra={
        onRetry && (
          <Button type="primary" icon={<ReloadOutlined />} loading={retrying} onClick={onRetry}>
            {t('common.retry')}
          </Button>
        )
      }
    />
  );
}

/** Refine HttpErrors produced by our data provider already carry a translated message. */
function describe(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'apiError' in error) {
    return getErrorMessage(error.apiError);
  }
  return getErrorMessage(error);
}
