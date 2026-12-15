// ESLint for the Node/TypeScript workspaces (apps/api, packages/shared).
// apps/mobile has its own config based on eslint-config-expo.
import js from '@eslint/js';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['apps/mobile/**', '**/dist/**', '**/src/generated/**', '**/node_modules/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      eqeqeq: ['error', 'smart'],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['**/src/server.ts'],
    rules: { 'no-console': 'off' },
  },
  eslintPluginPrettierRecommended,
]);
