import { ErrorComponent } from '@refinedev/antd';
import { useTranslation } from 'react-i18next';

import { Page } from './Page.tsx';

/** Catch-all route. Refine's ErrorComponent renders the translated 404 result + "Back to Home". */
export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <Page title={t('common.notFound')}>
      <ErrorComponent />
    </Page>
  );
}
