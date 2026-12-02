import { ReadOutlined } from '@ant-design/icons';
import { useNotificationProvider } from '@refinedev/antd';
import { Refine } from '@refinedev/core';
import routerProvider, { UnsavedChangesNotifier } from '@refinedev/react-router';
import { App as AntdApp, ConfigProvider } from 'antd';
import { useTranslation } from 'react-i18next';

import { ANTD_LOCALES, toSupportedLanguage } from '@/i18n/languages.ts';
import { antdTheme } from '@/theme/antdTheme.ts';

import { AppRoutes } from './AppRoutes.tsx';
import { BackendStatusGate } from './BackendStatusGate.tsx';
import { createDataProvider } from './dataProvider.ts';
import { useRefineI18nProvider } from './i18nProvider.ts';
import { shouldRetryQuery } from './queryRetry.ts';
import { SettingsLanguageSync } from './SettingsLanguageSync.tsx';
import { useAppResources } from './resources.tsx';

/** One data provider for the app's lifetime (it is stateless). */
const dataProvider = createDataProvider();

/** Refine's TanStack Query client: retry policy from queryRetry.ts. */
const reactQueryConfig = {
  clientConfig: { defaultOptions: { queries: { retry: shouldRetryQuery } } },
};

/**
 * Provider tree for the whole app, without the router (so tests can supply a MemoryRouter).
 *
 * ConfigProvider (theme tokens + Ant Design locale) → AntdApp (message/notification/modal
 * context) → Refine (data, routing, i18n, notifications, resources; also owns the TanStack
 * Query client) → BackendStatusGate (waits for GET /health) → routes.
 */
export function AppShell() {
  const { t, i18n } = useTranslation();
  const i18nProvider = useRefineI18nProvider();
  const resources = useAppResources();
  const language = toSupportedLanguage(i18n.language);

  return (
    <ConfigProvider theme={antdTheme} locale={ANTD_LOCALES[language]}>
      <AntdApp>
        <Refine
          dataProvider={dataProvider}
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
            reactQuery: reactQueryConfig,
            title: { text: t('common.appName'), icon: <ReadOutlined /> },
          }}
        >
          <BackendStatusGate>
            <SettingsLanguageSync />
            <AppRoutes />
          </BackendStatusGate>
          <UnsavedChangesNotifier />
        </Refine>
      </AntdApp>
    </ConfigProvider>
  );
}
