import baseConfig from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  // Written by `prisma generate`, never by hand.
  { ignores: ['src/generated/**'] },
  {
    // The backend takes only types from `shared`: nothing from the frontends' UI
    // components (ADR-0020), and from their API SDK only `import type`, which leaves no
    // code in the build (ADR-0021).
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@menu-labs/shared/ui', '@menu-labs/shared/ui/*'],
              message:
                'The UI components are for the frontends only (ADR-0020).',
            },
            {
              group: ['@menu-labs/shared/api', '@menu-labs/shared/api/*'],
              allowTypeImports: true,
              message:
                'The backend takes only types from the SDK — use `import type` (ADR-0021).',
            },
          ],
        },
      ],
    },
  },
];
