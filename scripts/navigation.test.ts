import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseRoute } from '../src/routes';

const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8');
const dataSheet = readFileSync(new URL('../src/components/DataSheetRoute.vue', import.meta.url), 'utf8');
const compareDock = readFileSync(new URL('../src/components/CompareDock.vue', import.meta.url), 'utf8');

test('the internal Data Sheet is absent from public navigation', () => {
  const publicNav = app.match(/<nav aria-label="Main">[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.ok(publicNav, 'expected the public main navigation');
  assert.doesNotMatch(publicNav, /href=["']#\/sheet["']/i);
  assert.doesNotMatch(app, /href=["']#\/sheet["']/i);
});

test('the direct #/sheet route still renders the existing audit tools', () => {
  assert.deepEqual(parseRoute({ pathname: '/dap-database/', hash: '#/sheet' }, '/dap-database/'), { name: 'sheet' });
  assert.match(app, /route\.name === 'sheet'/);
  assert.match(app, /<DataSheetRoute v-else-if="route\.name === 'sheet'"\s*\/>/);
  assert.match(dataSheet, /<SpreadsheetView\s+:csv="csv"\s+:daps="daps"/);
  assert.match(dataSheet, /<DapDetailsModal[\s\S]*?sheet-mode/);
});

test('the comparison tray only opens compare after a second player is selected', () => {
  assert.match(compareDock, /<a v-if="picks\.length >= 2"[^>]*:href="compareHash">Open compare<\/a>/);
  assert.match(compareDock, /<span v-else class="dock__wait">Select 1 more to compare<\/span>/);
});
