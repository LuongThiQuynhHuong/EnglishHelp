import { useTranslation } from 'react-i18next';

import { ComingSoon } from '@/shared/components/ComingSoon.tsx';
import { Page } from '@/shared/components/Page.tsx';

/** Home dashboard. Content (totals, lists, Quick Start Review) arrives in Phase 7. */
export function HomePage() {
  const { t } = useTranslation();

  return (
    <Page title={t('navigation.home')}>
      <ComingSoon />
    </Page>
  );
}
