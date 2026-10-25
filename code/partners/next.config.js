//@ts-check

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Next.js options go here
  // See: https://nextjs.org/docs/app/api-reference/config/next-config-js

  // Copies only the libraries the server uses into .next/standalone, which is all the
  // container image needs (.claude/agents/devops.md, Container Images).
  output: 'standalone',
  // Next traces typescript into the standalone output, but the server never loads it.
  // Paths are relative to this app's folder, so ../../ is the workspace root.
  outputFileTracingExcludes: {
    '*': ['../../node_modules/typescript/**'],
  },
};

module.exports = nextConfig;
