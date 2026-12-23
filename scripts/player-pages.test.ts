import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { playerDescription, playerTitle, recordedSpecs } from '../src/pageMeta';
import { isAppAddress, parseRoute, routePath } from '../src/routes';
import type { Dap } from '../src/types/dap';
import { dapPath, dapSlug } from '../src/utils/slugs';
import { notFoundPage, playerPage, sitemap } from './page-files';
import { structuredDataJson } from './structured-data';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const daps: Dap[] = JSON.parse(read('../src/data/daps.json'));
const base = '/dap-database/';
const at = (address: string) => {
  const url = new URL(address, 'https://example.com');
  return { pathname: url.pathname, hash: url.hash };
};
const template = read('../index.html').replace('</body>', `<script type="application/ld+json">${structuredDataJson(daps)}</script></body>`);
const pageFor = (dap: Dap) => playerPage(template, { dap, html: '<h1>Rendered</h1>', title: playerTitle(dap), description: playerDescription(dap), specs: recordedSpecs(dap) });

test('new and old player links open the same page and show the new address', () => {
  for (const address of [`${base}dap/fiio-m21/`, `${base}dap/fiio-m21`, `${base}dap/fiio-m21/index.html`, `${base}#/dap/fiio-m21`]) {
    const route = parseRoute(at(address), base);
    assert.deepEqual(route, { name: 'player', slug: 'fiio-m21' }, address);
    assert.equal(routePath(route, at(address), base), `${base}dap/fiio-m21/`);
  }
});

test('compare links and the catalog keep working', () => {
  const compare = at(`${base}#/compare?daps=a,b`);
  assert.deepEqual(parseRoute(compare, base), { name: 'compare' });
  assert.equal(routePath({ name: 'compare' }, compare, base), `${base}#/compare?daps=a,b`);
  assert.deepEqual(parseRoute(at(base), base), { name: 'players' });
  assert.deepEqual(parseRoute(at(`${base}#/`), base), { name: 'players' });
  assert.equal(routePath({ name: 'players' }, at(`${base}#/`), base), base);
});

test('the app only takes over links to its own pages', () => {
  for (const address of [base, `${base}dap/fiio-m21/`, `${base}#/compare`]) assert.ok(isAppAddress(at(address), base), address);
  for (const address of ['/', `${base}sitemap.xml`, `${base}dap/fiio-m21/preview.jpg`, `${base}dap/fiio-m21/#source`]) assert.ok(!isAppAddress(at(address), base), address);
});

test('every player has its own address, title and description', () => {
  assert.equal(new Set(daps.map(dapSlug)).size, daps.length);
  assert.ok(daps.every((dap) => /^[a-z0-9-]+$/.test(dapSlug(dap))));
  assert.equal(new Set(daps.map(playerTitle)).size, daps.length);
  assert.equal(new Set(daps.map(playerDescription)).size, daps.length);
  assert.ok(daps.every((dap) => playerDescription(dap).length <= 160));
});

test('a player page replaces everything the home page says about itself', () => {
  const dap = { ...daps[0], variant: '"Gold" <b>' };
  const html = pageFor(dap);
  const url = `https://jreqtech.github.io/dap-database/${dapPath(dap)}`;
  assert.ok(html.includes(`<link rel="canonical" href="${url}" />`));
  assert.ok(html.includes(`<meta property="og:image" content="${url}preview.jpg" />`));
  assert.ok(html.includes('<div id="app"><h1>Rendered</h1></div>'));
  assert.ok(html.includes('&quot;Gold&quot; &lt;b&gt; specs · DAP Database</title>'));
  assert.doesNotMatch(html, /social-image|Digital Audio Player Specs by JReq Tech/);

  const graph = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)![1])['@graph'] as Record<string, any>[];
  const product = graph.find((node) => node['@type'] === 'Product')!;
  assert.equal(product.url, url);
  assert.ok(product.additionalProperty.some((item: any) => item.name === 'DAC' && item.value === dap.dac));
  assert.equal(product.offers.price, dap.msrpUsd);
});

test('a changed index.html stops the build instead of leaving a wrong tag', () => {
  assert.throws(() => playerPage(template.replace('og:url', 'og:link'), { dap: daps[0], html: '', title: '', description: '', specs: [] }), /og:url/);
});

test('the sitemap lists the home page and every player, and the 404 page stays out of search', () => {
  const xml = sitemap(daps);
  assert.equal(xml.match(/<loc>/g)!.length, daps.length + 1);
  assert.ok(daps.every((dap) => xml.includes(`/dap-database/${dapPath(dap)}</loc>`)));
  assert.doesNotMatch(xml, /<lastmod><\/lastmod>/);
  assert.match(notFoundPage(template), /<meta name="robots" content="noindex" \/>/);
});
