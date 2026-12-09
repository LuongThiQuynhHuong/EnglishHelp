/**
 * Jest runs through jest-expo, which mocks Expo native modules for a Node environment.
 * Rules: MobileApp/AI/Rules/testing.md.
 */
/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  moduleNameMapper: {
    // Mirrors the `@/*` path in tsconfig.json (Metro reads tsconfig paths itself; Jest does not).
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testMatch: ['<rootDir>/src/**/*.test.{ts,tsx}'],
  testTimeout: 15000,
  restoreMocks: true,
  clearMocks: true,
};
