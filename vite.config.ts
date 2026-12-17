import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function bitsflowOfflineSwPlugin() {
  return {
    name: 'bitsflow-offline-sw-precache',
    closeBundle() {
      const distDir = path.resolve('dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!existsSync(swPath)) return;

      const precacheAssets: string[] = [];
      if (existsSync(assetsDir)) {
        for (const entry of readdirSync(assetsDir)) {
          if (/\.(js|css)$/i.test(entry) || /latin.*\.(woff2)$/i.test(entry)) {
            precacheAssets.push(`/assets/${entry}`);
          }
        }
      }

      const raw = readFileSync(swPath, 'utf8');
      const versionTag = `bitsflow-pwa-${Date.now().toString(36)}`;
      const updated = raw
        .replace('__BITSFLOW_SW_CACHE__', versionTag)
        .replace('__BITSFLOW_PRECACHE_ASSETS__', JSON.stringify(precacheAssets));
      writeFileSync(swPath, updated, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), bitsflowOfflineSwPlugin()],
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
  build: {
    sourcemap: false,
    minify: 'esbuild',
  },
});
