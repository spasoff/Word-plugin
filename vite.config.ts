import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { getHttpsServerOptions } from 'office-addin-dev-certs';

// Identifies a published build; the task pane reloads itself when Pages serves a newer one.
const BUILD = (process.env.GITHUB_SHA ?? 'dev').slice(0, 7) + '-' + Date.now().toString(36);

const versionFile: Plugin = {
  name: 'version-file',
  writeBundle() {
    writeFileSync(resolve(__dirname, 'dist/version.json'), JSON.stringify({ build: BUILD }) + '\n');
  },
};

export default defineConfig(async ({ command }) => ({
  define: {
    __BUILD__: JSON.stringify(BUILD),
    // Address of the company lookup service (worker/). Empty = the check is switched off.
    __LOOKUP_URL__: JSON.stringify(process.env.LOOKUP_URL ?? ''),
  },
  plugins: [versionFile],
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
