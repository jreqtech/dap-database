import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Separate from the app: its own root, port, cache and output folder.
// Production data, images and helper functions are imported, never copied or changed.
export default defineConfig({
  root: here('.'),
  base: '/',
  publicDir: here('../../public'),
  cacheDir: here('../../node_modules/.vite-true-scale'),
  resolve: { alias: { '@app': here('../../src') } },
  plugins: [vue()],
  server: { port: 5199, strictPort: true, fs: { allow: [here('../..')] } },
  build: { outDir: here('../../tmp/true-scale-dist'), emptyOutDir: true },
});
