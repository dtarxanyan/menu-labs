//@ts-check

// Texts in Armenian, English and Russian; the request config picks the language from the
// cookie (react-dev.md, Translations).
const createNextIntlPlugin = require('next-intl/plugin');
const withNextIntl = createNextIntlPlugin('./src/language/request-config.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Copies only the libraries the server uses into .next/standalone, which is all the
  // container image needs (.claude/agents/devops.md, Container Images).
  output: 'standalone',
  // The shared UI components are TypeScript source; this app compiles them (ADR-0020).
  transpilePackages: ['@menu-labs/shared'],
  // Next traces typescript into the standalone output, but the server never loads it.
  // Paths are relative to this app's folder, so ../../ is the workspace root.
  outputFileTracingExcludes: {
    '*': ['../../node_modules/typescript/**'],
  },
};

module.exports = withNextIntl(nextConfig);
