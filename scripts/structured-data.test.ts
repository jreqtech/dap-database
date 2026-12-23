import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Dap } from '../src/types/dap';
import { structuredDataJson } from './structured-data';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const daps: Dap[] = JSON.parse(read('../src/data/daps.json'));
const graph = JSON.parse(structuredDataJson(daps))['@graph'] as Record<string, any>[];
const ofType = (type: string) => graph.filter((node) => node['@type'] === type);

test('the site is named once, with JReq Tech as its publisher', () => {
  const [site, ...others] = ofType('WebSite');
  assert.equal(others.length, 0);
  assert.equal(site.name, 'DAP Database');
  assert.equal(ofType('Organization')[0]['@id'], site.publisher['@id']);
  assert.equal(ofType('Organization')[0].name, 'JReq Tech');
});

test('every player is listed as a portable media player with its own link', () => {
  const items = ofType('ItemList')[0].itemListElement.map((entry: any) => entry.item);
  assert.equal(items.length, daps.length);
  assert.equal(new Set(items.map((item: any) => item.url)).size, daps.length);
  assert.ok(items.every((item: any) => item['@type'] === 'Product' && item.name && item.brand.name && item.category === 'Portable media player'));
});

test('a value cannot close the script tag', () => {
  assert.doesNotMatch(structuredDataJson([{ ...daps[0], model: '</script>' }]), /</);
});

test('the app keeps the title and description that the page is served with', () => {
  const html = read('../index.html');
  const app = read('../src/App.vue');
  const title = html.match(/<title>(.*)<\/title>/)![1];
  const description = html.match(/name="description"\s+content="([^"]*)"/)![1];
  assert.ok(app.includes(`'${title}'`));
  assert.ok(app.includes(`'${description}'`));
});
