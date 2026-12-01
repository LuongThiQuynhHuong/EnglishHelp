import { useTranslation } from 'react-i18next';

import { ComingSoon } from '@/shared/components/ComingSoon.tsx';
import { Page } from '@/shared/components/Page.tsx';

/** Settings (language, review group size, import/export). Arrives in Phase 8. */
export function SettingsPage() {
  const { t } = useTranslation();

  return (
    <Page title={t('navigation.settings')}>
      <ComingSoon />
    </Page>
  );
}
