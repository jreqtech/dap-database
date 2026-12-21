import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  base: '/dap-database/',
  resolve: { alias: { '@app': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [vue()],
});
