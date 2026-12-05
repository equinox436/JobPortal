import base from '@recruit/shared-config/eslint';

export default [
  ...base,
  {
    rules: {
      // Sequelize models use property assignment patterns that trip this rule.
      '@typescript-eslint/no-this-alias': 'off',
    },
  },
];
