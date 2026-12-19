import js from '@eslint/js';
import globals from 'globals';

// Size and complexity limits come from ~/.claude/rules/code-quality.md §3.
export default [
  { ignores: ['node_modules/', '.wrangler/', '.agent-wiki/', 'report/', 'docs/mockups/'] },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.serviceworker, ...globals.node },
    },
    rules: {
      'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      'max-depth': ['error', 3],
      complexity: ['error', 12],
      'max-params': ['error', 5],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      eqeqeq: 'error',
    },
  },
  {
    files: ['test/**/*.mjs'],
    rules: { 'max-lines-per-function': 'off' },
  },
];
