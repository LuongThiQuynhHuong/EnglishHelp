import type { QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { paperTheme } from '@/theme/paperTheme';

import { AuthProvider } from './AuthProvider';
import { BackendStatusGate } from './BackendStatusGate';
import { QueryProvider } from './QueryProvider';
import { SnackbarProvider } from './SnackbarProvider';

/**
 * Every app-wide provider, in dependency order: layout (safe area) → theme → server state →
 * snackbar → backend reachable → session. Tests render screens inside the same stack (src/test).
 */
export function AppProviders({
  children,
  queryClient,
}: {
  children: ReactNode;
  queryClient?: QueryClient;
}) {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <QueryProvider client={queryClient}>
          <SnackbarProvider>
            <BackendStatusGate>
              <AuthProvider>{children}</AuthProvider>
            </BackendStatusGate>
          </SnackbarProvider>
        </QueryProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
