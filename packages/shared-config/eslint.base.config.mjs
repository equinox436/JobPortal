// Shared flat ESLint config for Node/TypeScript workspaces (api, shared-types).
// Usage in a workspace eslint.config.mjs:
//   import base from '@recruit/shared-config/eslint';
//   export default [...base, { /* workspace-specific rules */ }];
//
// Note: peer dependencies `eslint` (>=9) and `typescript-eslint` (>=8)
// must be installed in the consuming workspace.

import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['dist/**', 'build/**', 'coverage/**', 'node_modules/**', '*.config.*'],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
);
