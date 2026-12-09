import type * as AsyncStorageMock from '@react-native-async-storage/async-storage/jest/async-storage-mock';

import { cleanup, configure } from '@testing-library/react-native';

import { DEFAULT_LANGUAGE } from '@/config/constants';
// Importing @/i18n initializes i18next, as the root layout does in the app.
import { i18n } from '@/i18n';

// Full-app tests (src/test/journeys) load every module of a screen on its first render, which
// can take longer than the 1 s default of findBy*/waitFor.
const ASYNC_UTIL_TIMEOUT_MS = 5000;
configure({ asyncUtilTimeout: ASYNC_UTIL_TIMEOUT_MS });

// AsyncStorage is a native module; its package ships an in-memory mock for Jest.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof AsyncStorageMock>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

// mockApi (src/test/mockApi.ts) installs a fake XMLHttpRequest; put back what was there (Jest's
// Node environment has none), so no test sees a fake left over from another one.
const originalXMLHttpRequest = globalThis.XMLHttpRequest;

afterEach(async () => {
  globalThis.XMLHttpRequest = originalXMLHttpRequest;
  // Unmount first: a language change under a mounted tree would update it outside act().
  await cleanup();
  await i18n.changeLanguage(DEFAULT_LANGUAGE);
});
