import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/code/shared',
  plugins: [react()],
  test: {
    name: 'shared',
    watch: false,
    globals: true,
    environment: 'jsdom',
    // Tests live in tests/unit/, mirroring src/ (react-dev.md, Testing).
    include: ['tests/unit/**/*.spec.{ts,tsx}'],
    setupFiles: ['tests/support/vitest-setup.ts'],
    reporters: ['default'],
  },
}));
