import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { structuredDataJson } from './scripts/structured-data';

/** Writes the players into the page itself, so crawlers can read them without running the app. */
function structuredData(): Plugin {
  return {
    name: 'structured-data',
    transformIndexHtml() {
      const daps = JSON.parse(readFileSync(new URL('./src/data/daps.json', import.meta.url), 'utf8'));
      return [{ tag: 'script', attrs: { type: 'application/ld+json' }, children: structuredDataJson(daps), injectTo: 'body' }];
    },
  };
}

export default defineConfig({
  base: '/dap-database/',
  resolve: { alias: { '@app': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [vue(), structuredData()],
});
