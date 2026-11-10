import baseConfig from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    files: ['**/*.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          ignoredFiles: ['{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}'],
          // Used from src/ui/theme.css through `@import`, which the check does not read.
          ignoredDependencies: [
            'tailwindcss',
            'tw-animate-css',
            '@fontsource/noto-sans',
            '@fontsource/noto-sans-armenian',
          ],
        },
      ],
    },
    languageOptions: {
      parser: await import('jsonc-eslint-parser'),
    },
  },
  {
    // Files the shadcn CLI generates import each other by package path, as shadcn does in
    // a monorepo; rewriting them would have to be repeated on every `shadcn add`
    // (react-dev.md, Styling).
    files: ['src/ui/components/**'],
    rules: {
      '@nx/enforce-module-boundaries': 'off',
    },
  },
  {
    ignores: ['**/out-tsc'],
  },
];
