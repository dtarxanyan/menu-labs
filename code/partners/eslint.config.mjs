import nextEslintPluginNext from '@next/eslint-plugin-next';
import nx from '@nx/eslint-plugin';
import baseConfig from '../../eslint.config.mjs';

export default [
  // `core-web-vitals` already contains Next's recommended rules; React rules match `admin`.
  nextEslintPluginNext.configs['core-web-vitals'],
  ...nx.configs['flat/react'],
  ...baseConfig,
  {
    ignores: ['.next/**/*', '**/out-tsc'],
  },
];
