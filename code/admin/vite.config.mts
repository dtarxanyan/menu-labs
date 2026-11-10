/// <reference types='vitest' />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// Opened on every restaurant's own host — demo.menulabs.localhost:4400 — which Vite
// refuses unless it is allowed: its guard against DNS rebinding (ADR-0016).
const restaurantHosts = ['.localhost'];
// On this machine only. Not `localhost`: Node may open that on IPv6 alone, while
// browsers send *.localhost to 127.0.0.1 — the connection is refused.
const localAddress = '127.0.0.1';
const adminPath = '/admin';
const movedPermanently = 301;
// Only to read the path and query of a request's own `/admin?…`; never sent anywhere.
const addressParsingBase = 'http://admin.localhost';

/**
 * The API sends a person to `<restaurant address>/admin?code=…`, with no trailing slash
 * (SPEC-0001, FR19), while Vite serves only below `/admin/`. So `/admin` and
 * `/admin?…` are sent on to `/admin/`, the query kept.
 */
function adminWithoutSlash(): Plugin {
  const redirect = (
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ) => {
    const address = new URL(request.url ?? '/', addressParsingBase);
    if (address.pathname !== adminPath) {
      next();
      return;
    }
    response.statusCode = movedPermanently;
    response.setHeader('Location', `${adminPath}/${address.search}`);
    response.end();
  };
  return {
    name: 'admin-without-slash',
    configureServer: (server) => {
      server.middlewares.use(redirect);
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(redirect);
    },
  };
}

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/code/admin',
  // The admin lives at <restaurant address>/admin (ADR-0016).
  base: '/admin/',
  server: {
    port: 4400,
    host: localAddress,
    allowedHosts: restaurantHosts,
  },
  preview: {
    port: 4400,
    host: localAddress,
    allowedHosts: restaurantHosts,
  },
  plugins: [adminWithoutSlash(), react(), tailwindcss()],
  resolve: {
    alias: {
      '@': join(import.meta.dirname, './src'),
    },
  },
  build: {
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
  test: {
    name: 'admin',
    watch: false,
    globals: true,
    environment: 'jsdom',
    // Tests live in tests/unit/, mirroring src/ (react-dev.md, Testing).
    include: ['tests/unit/**/*.spec.{ts,tsx}'],
    setupFiles: ['tests/support/vitest-setup.ts'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
}));
