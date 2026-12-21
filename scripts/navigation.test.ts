import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
const store = readFileSync(new URL('../src/store.ts', import.meta.url), 'utf8');

test('the internal Data Sheet is absent from public navigation', () => {
  const publicNav = app.match(/<nav aria-label="Main">[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.ok(publicNav, 'expected the public main navigation');
  assert.doesNotMatch(publicNav, /href=["']#\/sheet["']/i);
  assert.doesNotMatch(app, /href=["']#\/sheet["']/i);
});

test('the direct #/sheet route still renders the existing audit tools', () => {
  assert.match(store, /if \(hash === '#\/sheet'\) return \{ name: 'sheet' \}/);
  assert.match(app, /route\.name === 'sheet'/);
  assert.match(app, /<SpreadsheetView\s+:csv="csv"\s+:daps="daps"/);
  assert.match(app, /<DapDetailsModal[\s\S]*?sheet-mode/);
});
