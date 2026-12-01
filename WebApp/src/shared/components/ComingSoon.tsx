import { useTranslation } from 'react-i18next';

import { EmptyState } from './EmptyState.tsx';

/**
 * Temporary content for pages whose feature is scheduled for a later phase. It is a complete,
 * translated state, not a broken placeholder. Remove a page's usage when its feature lands,
 * and delete this component when no page uses it any more.
 */
export function ComingSoon() {
  const { t } = useTranslation();

  return (
    <EmptyState
      title={t('common.comingSoon.title')}
      description={t('common.comingSoon.description')}
    />
  );
}
