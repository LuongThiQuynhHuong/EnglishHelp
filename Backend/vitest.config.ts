import { defineConfig } from 'vitest/config';

// Unit tests only: pure modules next to their source, no database or network.
// Integration tests have their own config: vitest.integration.config.ts (real PostgreSQL test DB).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    env: { NODE_ENV: 'test' },
    restoreMocks: true,
  },
});
