import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const rutaSrc = fileURLToPath(new URL('./src', import.meta.url));
const serverOnlyVacio = fileURLToPath(new URL('./test/server-only.js', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': rutaSrc,                     // mismo alias que jsconfig.json
      'server-only': serverOnlyVacio,   // fuera de Next este import lanza error
    },
  },
  test: {
    globalSetup: ['./test/global-setup.js'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/app/**', 'src/**/*.test.{js,jsx}'],
    },
    projects: [
      {
        extends: true,
        test: { name: 'unit', environment: 'node', include: ['src/**/*.test.js'] },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.jsx'],
          setupFiles: ['./test/setup-dom.js'],
        },
      },
    ],
  },
});