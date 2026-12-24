const globals = require('globals');

module.exports = [
  {
    ignores: ['node_modules/**', 'uploads/**', 'uploads-test/**', 'coverage/**'],
  },
  {
    files: ['**/*.js', 'eslint.config.cjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.jest },
    },
    rules: {
      'eqeqeq': ['error', 'always'],
      'no-undef': 'error',
      'no-unreachable': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
    },
  },
];
