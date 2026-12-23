import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Dap } from '../src/types/dap';
import { playerStructuredData, structuredDataJson } from './structured-data';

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

test('every player is listed by name with its own link, and not as a Product', () => {
  const items = ofType('ItemList')[0].itemListElement;
  assert.equal(items.length, daps.length);
  assert.equal(new Set(items.map((item: any) => item.url)).size, daps.length);
  assert.ok(items.every((item: any) => item.name && item.url));
  assert.doesNotMatch(structuredDataJson(daps), /"@type":"Product"/);
});

test('a player page has the list price as its offer, and is not a Product without one', () => {
  const node = (dap: Dap) => (playerStructuredData({ dap, title: '', description: '', specs: [] })['@graph'] as Record<string, any>[]).find((entry) => entry['@id']?.endsWith('#player'))!;
  const sample = { ...daps[0], msrpUsd: 800 };
  assert.deepEqual(node({ ...sample, status: 'Active' }).offers, { '@type': 'Offer', price: 800, priceCurrency: 'USD' });
  assert.equal(node({ ...sample, status: 'Discontinued' }).offers.availability, 'https://schema.org/Discontinued');
  const unpriced = node({ ...sample, msrpUsd: null });
  assert.equal(unpriced['@type'], 'ProductModel');
  assert.ok(!('offers' in unpriced));
  assert.ok(daps.map(node).every((entry) => entry['@type'] !== 'Product' || entry.offers.price > 0));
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
