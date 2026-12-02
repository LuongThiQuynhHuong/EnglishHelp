import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  // DEV_HTTPS_* deliberately lacks the VITE_ prefix: Vite exposes VITE_* variables to browser
  // code, and certificate paths are dev-server settings only.
  const devEnv = loadEnv(mode, process.cwd(), 'DEV_HTTPS_');

  return {
    plugins: [react()],
    resolve: {
      // `@/` = `src/`, mirrored by `paths` in tsconfig.app.json.
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      strictPort: true,
      https: resolveDevHttps(devEnv.DEV_HTTPS_CERT_PATH, devEnv.DEV_HTTPS_KEY_PATH),
    },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['./src/test/setup.ts'],
      // Page tests render the whole app and type into forms key by key; under parallel load the
      // first one in a file (cold antd/Refine) can take several seconds. 5s default is too tight.
      testTimeout: 15_000,
      restoreMocks: true,
      // Undo vi.stubGlobal (e.g. the fake `fetch` from src/test/mockApi.ts) after every test.
      unstubGlobals: true,
      server: {
        deps: {
          // Process Refine through Vite like app code. Otherwise Node loads a second copy of
          // react-router for Refine's router bindings, and they cannot see the test's <Router>.
          inline: [/@refinedev\//],
        },
      },
    },
  };
});

/**
 * Optional HTTPS for the dev server (see Backend/AI/Rules/local-setup.md → Optional HTTPS).
 * Both paths or neither; paths are relative to WebApp/.
 */
function resolveDevHttps(
  certPath: string | undefined,
  keyPath: string | undefined,
): { cert: Buffer; key: Buffer } | undefined {
  const cert = certPath?.trim() ?? '';
  const key = keyPath?.trim() ?? '';
  if (cert === '' && key === '') return undefined;
  if (cert === '' || key === '') {
    throw new Error(
      'Set both DEV_HTTPS_CERT_PATH and DEV_HTTPS_KEY_PATH in .env.local, or neither.',
    );
  }
  return { cert: readFileSync(resolve(cert)), key: readFileSync(resolve(key)) };
}
