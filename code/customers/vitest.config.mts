import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { join } from 'node:path';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/code/customers',
  plugins: [react()],
  resolve: {
    alias: {
      '@': join(import.meta.dirname, './src'),
    },
  },
  test: {
    name: 'customers',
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
