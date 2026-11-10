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
    // These files import each other by package path. shadcn's, as shadcn does in a
    // monorepo — rewriting them would have to be repeated on every `shadcn add`
    // (react-dev.md, Styling); ours beside them and the SDK's, because Turbopack does
    // not map `./x.js` to `x.tsx` inside a package and the `nodenext` check needs the
    // extension (ML-0010).
    files: ['src/ui/**', 'src/api/**'],
    rules: {
      '@nx/enforce-module-boundaries': 'off',
    },
  },
  {
    ignores: ['**/out-tsc'],
  },
];
