import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'e2e/**',
      'test-results/**',
      'playwright-report/**',
      '.superpowers/**',
      'test-fixtures/**',
      'app.js',
      'lib/**',
      'assets/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      'no-console': [
        'warn',
        {
          allow: [
            'warn',
            'error',
            'info',
            'time',
            'timeEnd',
            'group',
            'groupCollapsed',
            'groupEnd',
            'table',
          ],
        },
      ],
    },
  },
  {
    files: ['test/**/*.js', '*.config.js', '*.config.mjs'],
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
  },
  {
    files: ['**/*.d.ts'],
    rules: {
      '@typescript-eslint/no-misused-new': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
    },
  },
  prettier,
];
