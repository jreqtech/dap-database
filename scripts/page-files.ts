import type { Dap } from '../src/types/dap';
import { dapPath, siteUrl } from '../src/utils/slugs';
import { playerStructuredData, scriptJson, type PlayerPageData } from './structured-data';

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Every tag must be there exactly once, so a change to index.html can't quietly leave the home page's text on player pages. */
function replaceOnce(html: string, pattern: RegExp, next: string): string {
  const found = html.match(new RegExp(pattern.source, `${pattern.flags}g`))?.length ?? 0;
  if (found !== 1) throw new Error(`Expected one match for ${pattern} in index.html, found ${found}`);
  return html.replace(pattern, () => next);
}
const meta = (html: string, attribute: 'name' | 'property', key: string, content: string) =>
  replaceOnce(html, new RegExp(`<meta\\s+${attribute}="${key}"\\s+content="[^"]*"\\s*/?>`), `<meta ${attribute}="${key}" content="${escape(content)}" />`);

export const previewName = 'preview.jpg';

/** The built index.html, turned into one player's page. */
export function playerPage(template: string, page: PlayerPageData & { html: string }): string {
  const { dap, title, description } = page;
  const url = `${siteUrl}${dapPath(dap)}`;
  const image = `${url}${previewName}`;
  const imageAlt = `${[dap.brand, dap.model, dap.variant].filter(Boolean).join(' ')} photo and main specs, from DAP Database by JReq Tech.`;
  let html = replaceOnce(template, /<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`);
  html = replaceOnce(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`);
  html = meta(html, 'name', 'description', description);
  html = meta(html, 'name', 'keywords', [dap.brand, dap.model, dap.variant, 'specs', 'digital audio player', 'DAP'].filter(Boolean).join(', '));
  html = meta(html, 'property', 'og:title', title);
  html = meta(html, 'property', 'og:description', description);
  html = meta(html, 'property', 'og:url', url);
  html = meta(html, 'property', 'og:image', image);
  html = meta(html, 'property', 'og:image:secure_url', image);
  html = meta(html, 'property', 'og:image:type', 'image/jpeg');
  html = meta(html, 'property', 'og:image:alt', imageAlt);
  html = meta(html, 'name', 'twitter:title', title);
  html = meta(html, 'name', 'twitter:description', description);
  html = meta(html, 'name', 'twitter:image', image);
  html = meta(html, 'name', 'twitter:image:alt', imageAlt);
  html = replaceOnce(html, /<script type="application\/ld\+json">[^<]*<\/script>/, `<script type="application/ld+json">${scriptJson(playerStructuredData(page))}</script>`);
  return replaceOnce(html, /<div id="app"><\/div>/, `<div id="app">${page.html}</div>`);
}

/** Shown by GitHub Pages for any address without a file. The app then says that the player isn't in the database. */
export function notFoundPage(template: string): string {
  return replaceOnce(template, /<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex" />');
}

export function sitemap(daps: Dap[]): string {
  const day = (dap: Dap) => dap.lastUpdated.slice(0, 10);
  const latest = daps.map(day).sort().at(-1) ?? '';
  const entry = (path: string, date: string) => `  <url><loc>${siteUrl}${path}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entry('', latest),
    ...daps.map((dap) => entry(dapPath(dap), day(dap))),
    '</urlset>',
    '',
  ].join('\n');
}
