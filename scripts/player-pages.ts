import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { dapPath } from '../src/utils/slugs';
import { notFoundPage, playerPage, previewName, sitemap } from './page-files';
import { previewImage, type PreviewData } from './preview-image';
import type { PlayerPageData } from './structured-data';

/* Runs after "vite build". Gives every player in the data a page of its own in dist/dap/<slug>/, plus the sitemap and 404 page. */
const dist = new URL('../dist/', import.meta.url);
const rendererDir = new URL('../node_modules/.tmp/renderer/', import.meta.url);

await build({
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.ts', outDir: fileURLToPath(rendererDir), emptyOutDir: true, copyPublicDir: false },
});
const renderer = await import(new URL('entry-server.js', rendererDir).href) as { renderPlayers: () => Promise<Array<PlayerPageData & PreviewData & { html: string }>> };

const template = await readFile(new URL('index.html', dist), 'utf8');
const pages = await renderer.renderPlayers();
if (new Set(pages.map((page) => dapPath(page.dap))).size !== pages.length) throw new Error('Two players share one page address. Give one of them a different model or variant.');

const queue = [...pages];
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  for (let page = queue.shift(); page; page = queue.shift()) {
    const folder = new URL(dapPath(page.dap), dist);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL('index.html', folder), playerPage(template, page));
    await writeFile(new URL(previewName, folder), await previewImage(page));
  }
}));
await writeFile(new URL('404.html', dist), notFoundPage(template));
await writeFile(new URL('sitemap.xml', dist), sitemap(pages.map((page) => page.dap)));
console.log(`Wrote ${pages.length} player pages, sitemap.xml and 404.html`);
