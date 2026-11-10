import baseConfig from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  // Written by `prisma generate`, never by hand.
  { ignores: ['src/generated/**'] },
  {
    // The backend takes only types from `shared`; the UI components are the frontends'
    // (ADR-0020).
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@menu-labs/shared/ui', '@menu-labs/shared/ui/*'],
              message:
                'The UI components are for the frontends only; the backend imports types from @menu-labs/shared (ADR-0020).',
            },
          ],
        },
      ],
    },
  },
];
