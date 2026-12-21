import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { affiliatePrograms, requiredDisclosures, splitShopLinks, withAffiliate, type AffiliateProgram } from '../src/utils/affiliates';
import { appendLink, csvCells, editCsvCells } from './affiliates/csv-edit';
import { handleOf, matchProducts, newMatches, replaceStoreLink, type Row, type ShopifyProduct } from './affiliates/shop-links';

const programs: AffiliateProgram[] = [{ store: 'HiFiGo', hosts: ['hifigo.com'], params: { rfsn: '123.abc' } }];

test('adds the affiliate code to links for a program store only', () => {
  assert.deepEqual(withAffiliate({ label: 'HiFiGo', url: 'https://hifigo.com/products/fiio-m21' }, programs), { label: 'HiFiGo', url: 'https://hifigo.com/products/fiio-m21?rfsn=123.abc', affiliate: true });
  assert.equal(withAffiliate({ label: 'HiFiGo', url: 'https://www.hifigo.com/products/x?variant=9' }, programs).url, 'https://www.hifigo.com/products/x?variant=9&rfsn=123.abc');
  assert.equal(withAffiliate({ label: 'HiFiGo', url: 'https://hifigo.com/products/x?rfsn=old' }, programs).url, 'https://hifigo.com/products/x?rfsn=123.abc');
  assert.deepEqual(withAffiliate({ label: 'Amazon', url: 'https://www.amazon.com/dp/B0' }, programs), { label: 'Amazon', url: 'https://www.amazon.com/dp/B0' });
  assert.equal(withAffiliate({ label: 'Fake', url: 'https://nothifigo.com/x' }, programs).affiliate, undefined);
});

test('Amazon US links get the Associates tag and its required disclosure; other Amazon regions do not', () => {
  assert.equal(withAffiliate({ label: 'Amazon US', url: 'https://www.amazon.com/dp/B0C' }).url, 'https://www.amazon.com/dp/B0C?tag=jreqtech05-20');
  assert.equal(withAffiliate({ label: 'Amazon AU', url: 'https://www.amazon.com.au/dp/B0C' }).affiliate, undefined);
  assert.deepEqual(requiredDisclosures([withAffiliate({ label: 'Amazon US', url: 'https://www.amazon.com/dp/B0C' })]), ['As an Amazon Associate I earn from qualifying purchases.']);
});

test('the HiFiGo program carries a Refersion code', () => {
  const hifigo = affiliatePrograms.find((program) => program.store === 'HiFiGo');
  assert.match(hifigo?.params.rfsn ?? '', /^\d+\.[a-z0-9]+$/);
});

test('every shop gets a plain link, and affiliate shops also get a coded link', () => {
  const links = splitShopLinks('https://fiio.com/m21', [
    { label: 'HiFiGo', url: 'https://hifigo.com/products/fiio-m21?rfsn=1', affiliate: true },
    { label: 'Amazon US', url: 'https://www.amazon.com/dp/B0' },
  ], programs);
  assert.deepEqual(links.regular.map((link) => link.label), ['Official store', 'HiFiGo', 'Amazon US']);
  assert.equal(links.regular[1].url, 'https://hifigo.com/products/fiio-m21', 'the regular HiFiGo button has no code');
  assert.equal(links.regular[1].affiliate, undefined);
  assert.deepEqual(links.affiliate.map((link) => link.url), ['https://hifigo.com/products/fiio-m21?rfsn=1']);
});

const row = (index: number, brand: string, model: string, extra: Partial<Row> = {}): Row => ({ index, brand, model, variant: '', buyLinks: '', officialStoreUrl: '', ...extra });
const product = (title: string, handle: string): ShopifyProduct => ({ title, handle, variants: [{ available: true }] });

test('matches HiFiGo products to players by brand and the longest model name', () => {
  const rows = [row(0, 'FiiO', 'M11'), row(1, 'FiiO', 'M11 Plus'), row(2, 'HiBy', 'R6'), row(3, 'Astell&Kern', 'SP3000')];
  const matches = matchProducts(rows, [
    product('FiiO M11 Plus ESS Android Music Player', 'fiio-m11-plus'),
    product('HiBy R6 Pro II Music Player', 'hiby-r6-pro-ii'),
    product('Astell & Kern SP3000 Flagship DAP', 'ak-sp3000'),
    product('FiiO M11 Plus Leather Case', 'fiio-m11-plus-case'),
  ]);
  const found = (index: number) => matches.filter((match) => match.row.index === index);
  assert.equal(found(0).length, 0, 'M11 does not take the M11 Plus listing');
  assert.equal(found(1)[0]?.confident, true);
  assert.equal(found(2)[0]?.confident, false, 'R6 Pro II is flagged, not linked to R6');
  assert.equal(found(3)[0]?.url, 'https://hifigo.com/products/ak-sp3000');
});

test('a sold-out listing is flagged for a person, not added', () => {
  const [match] = matchProducts([row(0, 'Cayin', 'N8iii')], [{ title: 'Cayin N8iii', handle: 'cayin-n8iii', variants: [{ available: false }] }]);
  assert.equal(match.confident, false);
  assert.match(match.reason, /sold out/);
});

test('skips players that already have a HiFiGo link and flags duplicate listings', () => {
  const rows = [row(0, 'FiiO', 'M21', { buyLinks: 'HiFiGo|https://hifigo.com/products/fiio-m21' }), row(1, 'FiiO', 'JM21')];
  const matches = newMatches(rows, [product('FiiO M21', 'fiio-m21'), product('FiiO JM21', 'fiio-jm21'), product('FiiO JM21 Gift Set', 'fiio-jm21-set')]);
  assert.deepEqual(matches.map((match) => [match.row.index, match.confident]), [[1, false], [1, false]]);
  assert.equal(handleOf('https://hifigo.com/products/fiio-m21?variant=1'), 'fiio-m21');
});

test('editing one CSV cell leaves the rest of the file untouched', () => {
  const csv = readFileSync(new URL('../src/data/daps.csv', import.meta.url), 'utf8');
  const table = csvCells(csv);
  const column = table.headers.indexOf('buy_links');
  assert.ok(table.rows.length > 200);
  assert.ok(table.rows.every((cells) => cells.length >= table.headers.length), 'every row has every column');
  assert.equal(editCsvCells(csv, table, table.rows.map((cells, index) => ({ row: index, column, value: cells[column].value }))).length, csv.length);

  const small = 'Brand,Model,buy_links\nFiiO,M21,"A|https://a.com"\nHiBy,R4,\n';
  const parsed = csvCells(small);
  const edited = editCsvCells(small, parsed, [{ row: 1, column: 2, value: appendLink('', 'HiFiGo', 'https://hifigo.com/products/hiby-r4') }]);
  assert.equal(edited, 'Brand,Model,buy_links\nFiiO,M21,"A|https://a.com"\nHiBy,R4,HiFiGo|https://hifigo.com/products/hiby-r4\n');
  assert.equal(appendLink('A|https://a.com', 'B', 'https://b.com'), 'A|https://a.com; B|https://b.com');
});

test('a dead HiFiGo link is replaced, other shops are kept', () => {
  const dead = 'https://hifigo.com/products/old-handle';
  assert.equal(replaceStoreLink(`Amazon US|https://www.amazon.com/dp/B0; HiFiGo|${dead}`, 'https://hifigo.com/products/new', new Set([dead])), 'Amazon US|https://www.amazon.com/dp/B0; HiFiGo|https://hifigo.com/products/new');
  const rows = [row(0, 'FiiO', 'M23', { buyLinks: `HiFiGo|${dead}` })];
  assert.equal(newMatches(rows, [product('FiiO M23 Player', 'fiio-m23-player')]).length, 0, 'a working link is left alone');
  assert.equal(newMatches(rows, [product('FiiO M23 Player', 'fiio-m23-player')], new Set([dead]))[0]?.confident, true);
});
