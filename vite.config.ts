import { defineConfig } from 'vite';
import { getHttpsServerOptions } from 'office-addin-dev-certs';

export default defineConfig(async ({ command }) => ({
  root: 'src/addin',
  publicDir: '../../public',
  base: './',
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    rollupOptions: { input: 'src/addin/taskpane.html' },
  },
  server: {
    port: 3000,
    strictPort: true,
    // Word only loads add-ins over HTTPS; this installs a trusted localhost certificate.
    https: command === 'serve' ? await getHttpsServerOptions() : undefined,
  },
}));
