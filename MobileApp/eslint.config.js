const path = require('node:path');

const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');

/**
 * Expo's recommended rules (React, hooks, imports, RN globals), then the same strict, type-aware
 * TypeScript rules as the WebApp, then Prettier last so formatting never fights linting.
 */
module.exports = defineConfig(
  {
    ignores: ['node_modules/', 'coverage/', '.expo/', 'dist/', 'android/', 'ios/', 'expo-env.d.ts'],
  },
  expoConfig,
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: path.resolve('.') },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
      // Flags calls such as `i18n.t()` on the i18next instance because the package also exports
      // a function named `t`. The instance methods are what we mean, and TypeScript types them.
      'import/no-named-as-default-member': 'off',
    },
  },
  prettier,
);
