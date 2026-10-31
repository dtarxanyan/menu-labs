import baseConfig from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  // Written by `prisma generate`, never by hand.
  { ignores: ['src/generated/**'] },
];
