import { ReadOutlined } from '@ant-design/icons';
import { useNotificationProvider } from '@refinedev/antd';
import { Refine } from '@refinedev/core';
import routerProvider, { UnsavedChangesNotifier } from '@refinedev/react-router';
import { QueryClient } from '@tanstack/react-query';
import { App as AntdApp, ConfigProvider } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { createAuthProvider } from '@/features/auth/authProvider.ts';
import { UnauthorizedRedirect } from '@/features/auth/components/UnauthorizedRedirect.tsx';
import { ANTD_LOCALES, toSupportedLanguage } from '@/i18n/languages.ts';
import { antdTheme } from '@/theme/antdTheme.ts';

import { AppRoutes } from './AppRoutes.tsx';
import { BackendStatusGate } from './BackendStatusGate.tsx';
import { createDataProvider } from './dataProvider.ts';
import { useRefineI18nProvider } from './i18nProvider.ts';
import { shouldRetryQuery } from './queryRetry.ts';
import { useAppResources } from './resources.tsx';

/** One data provider for the app's lifetime (it is stateless). */
const dataProvider = createDataProvider();

/** The TanStack Query client Refine uses: retry policy from queryRetry.ts. */
function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: shouldRetryQuery } } });
}

/**
 * Provider tree for the whole app, without the router (so tests can supply a MemoryRouter).
 *
 * ConfigProvider (theme tokens + Ant Design locale) → AntdApp (message/notification/modal
 * context) → Refine (data, routing, i18n, auth, notifications, resources, TanStack Query) →
 * BackendStatusGate (waits for GET /health) → routes (which guard the signed-in area).
 *
 * The Query client is created here, not by Refine, because signing in and out must clear its
 * cache (authProvider.ts). One per mounted app, so tests never share cached data.
 */
export function AppShell() {
  const { t, i18n } = useTranslation();
  const i18nProvider = useRefineI18nProvider();
  const resources = useAppResources();
  const language = toSupportedLanguage(i18n.language);
  const [queryClient] = useState(createQueryClient);
  const authProvider = useMemo(() => createAuthProvider(queryClient), [queryClient]);

  return (
    <ConfigProvider theme={antdTheme} locale={ANTD_LOCALES[language]}>
      <AntdApp>
        <Refine
          dataProvider={dataProvider}
          authProvider={authProvider}
          routerProvider={routerProvider}
          i18nProvider={i18nProvider}
          notificationProvider={useNotificationProvider}
          resources={resources}
          options={{
            // Refine telemetry would call an external service; the app must work offline and
            // send no data anywhere.
            disableTelemetry: true,
            syncWithLocation: true,
            warnWhenUnsavedChanges: true,
            reactQuery: { clientConfig: queryClient },
            title: { text: t('common.appName'), icon: <ReadOutlined /> },
          }}
        >
          <BackendStatusGate>
            <UnauthorizedRedirect />
            <AppRoutes />
          </BackendStatusGate>
          <UnsavedChangesNotifier />
        </Refine>
      </AntdApp>
    </ConfigProvider>
  );
}
