import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Dap } from '@app/types/dap';
import { COMMON, formatMoney, formatRate, getRates, isUsable, parseRates, priceText, rateDate, searchCurrencies, sortCurrencies, type RateTable } from '../src/currency';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 21, 3);
const rows = [
  { date: '2026-12-21', base: 'USD', quote: 'USD', rate: 1 },
  { date: '2026-12-21', base: 'USD', quote: 'PHP', rate: 64.144 },
  { date: '2026-12-21', base: 'USD', quote: 'EUR', rate: 0.93423 },
  { date: '2026-12-21', base: 'USD', quote: 'JPY', rate: 161.5 },
  { date: '2026-12-20', base: 'USD', quote: 'KWD', rate: 0.3 },
  { date: '2026-12-20', base: 'USD', quote: 'JEP', rate: 0.78 },
  { date: '2026-12-20', base: 'USD', quote: 'ADA', rate: 7.5 },
  { date: '2026-12-20', base: 'USD', quote: 'XAU', rate: 0.0002 },
];
const names = [
  ['USD', 'United States Dollar', 'currency'], ['PHP', 'Philippine Peso', 'currency'], ['EUR', 'Euro', 'currency'], ['JPY', 'Japanese Yen', 'currency'],
  ['KWD', 'Kuwaiti Dinar', 'currency'], ['JEP', 'Jersey Pound', 'currency'], ['ADA', 'Cardano', 'crypto'], ['XAU', 'Gold', 'metal'],
].map(([iso_code, name, type]) => ({ iso_code, name, type }));
const table = parseRates(rows, names, NOW);

test('every currency the provider lists is offered, without crypto or metals', () => {
  assert.deepEqual(Object.keys(table.rates).sort(), ['EUR', 'JEP', 'JPY', 'KWD', 'PHP', 'USD']);
  assert.deepEqual(table.rates.PHP, { code: 'PHP', name: 'Philippine Peso', rate: 64.144, date: '2026-12-21' });
});

test('damaged answers are refused, and damaged rows are left out', () => {
  for (const bad of [null, {}, [], 'x', [{ quote: 'PHP', base: 'USD', rate: 'NaN', date: '2026-12-21' }]]) assert.throws(() => parseRates(bad, names, NOW));
  assert.throws(() => parseRates(rows, null, NOW));
  const partly = parseRates([...rows, ...[0, -1, null, Infinity].map((rate) => ({ date: '2026-12-21', base: 'USD', quote: 'CAD', rate })), { date: 'soon', base: 'USD', quote: 'GBP', rate: 1 }, { date: '2026-12-21', base: 'EUR', quote: 'INR', rate: 90 }],
    [...names, ...['CAD', 'GBP', 'INR'].map((iso_code) => ({ iso_code, name: iso_code, type: 'currency' }))], NOW);
  assert.deepEqual(Object.keys(partly.rates).filter((code) => ['CAD', 'GBP', 'INR'].includes(code)), []);
});

test('impossible calendar dates are rejected in provider answers and cached rates', () => {
  const currencies = [['USD', 'US dollar'], ['PHP', 'Philippine peso']]
    .map(([iso_code, name]) => ({ iso_code, name, type: 'currency' }));
  assert.throws(() => parseRates([{ date: '2026-02-31', base: 'USD', quote: 'PHP', rate: 65 }], currencies, NOW));
  assert.equal(isUsable({
    fetchedAt: NOW,
    rates: { PHP: { code: 'PHP', name: 'Philippine peso', rate: 65, date: '2026-02-31' } },
  }, NOW), false);
  assert.equal(parseRates([{ date: '2024-02-29', base: 'USD', quote: 'PHP', rate: 65 }], currencies, NOW).rates.PHP.date, '2024-02-29');
  assert.throws(() => parseRates([{ date: '2025-02-29', base: 'USD', quote: 'PHP', rate: 65 }], currencies, NOW));
});

test('conversion multiplies the USD price and says it is approximate', () => {
  assert.deepEqual(priceText(649.99, table.rates.PHP), { text: '₱41,693', approximate: true, usd: '$649.99' });
  assert.deepEqual(priceText(649.99, table.rates.JPY), { text: '¥104,973', approximate: true, usd: '$649.99' });
  assert.equal(priceText(80, table.rates.EUR).text, '€74.74');
});

test('USD, and any currency without a rate, shows the recorded price untouched', () => {
  for (const rate of [null, undefined, table.rates.USD]) assert.deepEqual(priceText(649.99, rate), { text: '$649.99', approximate: false, usd: '$649.99' });
  assert.deepEqual(priceText('about $500', table.rates.PHP), { text: 'about $500', approximate: false, usd: 'about $500' });
});

test('converting never changes a record', () => {
  const daps = JSON.parse(readFileSync(new URL('../../../src/data/daps.json', import.meta.url), 'utf8')) as Dap[];
  const before = JSON.stringify(daps);
  for (const dap of daps) priceText(dap.msrpUsd, table.rates.JPY);
  assert.equal(JSON.stringify(daps), before);
});

test('each currency gets its own decimals below 100 and whole units above', () => {
  assert.equal(formatMoney(52.5, 'JPY'), '¥53');
  assert.equal(formatMoney(52.5, 'EUR'), '€52.50');
  assert.match(formatMoney(52.5, 'KWD'), /52\.500$/);
  assert.equal(formatMoney(1234.56, 'EUR'), '€1,235');
});

test('the rate itself keeps enough digits to check a price by hand', () => {
  assert.equal(formatRate(table.rates.EUR), '€0.93423');
  assert.equal(formatRate(table.rates.JPY), '¥161.5');
});

test('a symbol shared by several currencies is never shown alone', () => {
  for (const code of ['SGD', 'AUD', 'CAD', 'HKD', 'MXN', 'CNY', 'EGP', 'SEK']) assert.doesNotMatch(formatMoney(500, code), /^([$£¥]|kr)\s?\d/, code);
  assert.equal(formatMoney(500, 'KRW'), '₩500');
  assert.equal(formatMoney(500, 'GBP'), '£500');
  assert.match(formatMoney(500, 'MYR'), /^RM\s?500$/);
});

test('common currencies come first, in the requested order', () => {
  assert.deepEqual(COMMON, ['USD', 'PHP', 'EUR', 'GBP', 'JPY', 'CNY', 'KRW', 'SGD', 'MYR', 'AUD', 'CAD', 'INR']);
  const { common, others } = sortCurrencies(table);
  assert.deepEqual(common.map((item) => item.code), ['USD', 'PHP', 'EUR', 'JPY']);
  assert.deepEqual(others.map((item) => item.code), ['JEP', 'KWD']);
});

test('search finds a currency by code, name or symbol', () => {
  const found = (query: string) => searchCurrencies(table, query).map((item) => item.code);
  assert.deepEqual(found('php'), ['PHP']);
  assert.deepEqual(found(' PESO '), ['PHP']);
  assert.deepEqual(found('₱'), ['PHP']);
  assert.equal(found('je')[0], 'JEP');
  assert.deepEqual(found('zzz'), []);
});

test('the rate date is shown as published, in any time zone', () => {
  assert.equal(rateDate('2026-12-21'), 'Dec 21, 2026');
});

function world(stored: RateTable | null, answer: 'ok' | 'offline' | 'error' | 'junk') {
  const calls: string[] = [];
  const saved: RateTable[] = [];
  const fetcher = async (url: string) => {
    calls.push(url);
    if (answer === 'offline') throw new TypeError('Failed to fetch');
    return { ok: answer !== 'error', json: async () => (answer === 'junk' ? { hello: 1 } : url.includes('currencies') ? names : rows) };
  };
  return { calls, saved, run: (now = NOW) => getRates({ stored, now, fetcher, save: (value) => saved.push(value) }) };
}

test('fresh cached rates are used without a request', async () => {
  const site = world({ ...table, fetchedAt: NOW - 11 * HOUR }, 'ok');
  assert.ok(await site.run());
  assert.equal(site.calls.length, 0);
});

test('old cached rates are refreshed and saved', async () => {
  const site = world({ ...table, fetchedAt: NOW - 13 * HOUR }, 'ok');
  assert.equal((await site.run())!.fetchedAt, NOW);
  assert.equal(site.saved.length, 1);
});

test('when the provider fails, recent cached rates stay in use and very old ones do not', async () => {
  for (const failure of ['offline', 'error', 'junk'] as const) {
    assert.ok(await world({ ...table, fetchedAt: NOW - 48 * HOUR }, failure).run(), failure);
    assert.equal(await world({ ...table, fetchedAt: NOW - 8 * 24 * HOUR }, failure).run(), null, failure);
    assert.equal(await world(null, failure).run(), null, failure);
  }
});

test('damaged cached data is ignored', () => {
  for (const bad of [null, 5, {}, { fetchedAt: NOW, rates: null }, { fetchedAt: 'x', rates: {} }, { fetchedAt: NOW + 48 * HOUR, rates: table.rates }, { fetchedAt: NOW, rates: { PHP: { code: 'PHP', name: 'x', rate: 'free', date: '2026-12-21' } } }]) {
    assert.equal(isUsable(bad, NOW), false, JSON.stringify(bad));
  }
});
