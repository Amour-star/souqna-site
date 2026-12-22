import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath, URL} from 'node:url';

export default defineConfig(({isSsrBuild}) => ({
  plugins: [react()],
  resolve: {
    alias: {'@': fileURLToPath(new URL('./src', import.meta.url))},
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== 'true',
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
    allowedHosts: true,
  },
  build: {
    // `--ssr` builds the self-hosting server (hosting/), which needs no public files or vendor chunks.
    copyPublicDir: !isSsrBuild,
    target: isSsrBuild ? 'node22' : 'es2020',
    sourcemap: false,
    // The only chunk over the default 500 kB limit is the Firestore SDK, which
    // is lazily imported and never reaches signed-out visitors.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Route-level code splitting is handled by React.lazy; these manual
        // chunks keep the heavy third-party libraries out of the entry bundle.
        manualChunks: isSsrBuild ? undefined : {
          react: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
          i18n: ['i18next', 'react-i18next'],
        },
      },
    },
  },
}));
