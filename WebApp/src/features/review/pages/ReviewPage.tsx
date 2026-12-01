import { useTranslation } from 'react-i18next';

import { ComingSoon } from '@/shared/components/ComingSoon.tsx';
import { Page } from '@/shared/components/Page.tsx';

/** Review setup (mode + quantity). The review flow arrives in Phase 7. */
export function ReviewPage() {
  const { t } = useTranslation();

  return (
    <Page title={t('navigation.review')}>
      <ComingSoon />
    </Page>
  );
}
