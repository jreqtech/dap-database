import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { asThemeChoice, resolveTheme } from '../src/theme';

test('system is the default, and unknown stored values fall back to it', () => {
  for (const stored of [undefined, null, '', 'sepia', 3]) assert.equal(asThemeChoice(stored), 'system');
  assert.equal(asThemeChoice('dark'), 'dark');
});

test('system follows the device, and a manual choice overrides it', () => {
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

/** The page sets its theme before the app loads, so the script in index.html must agree with the app. */
function firstPaint(stored: string | null, systemDark: boolean, blocked = false) {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)![1];
  const root = { dataset: {} as Record<string, string> };
  const meta = { content: '' };
  runInNewContext(script, {
    document: { documentElement: root, querySelector: () => meta },
    localStorage: { getItem: () => { if (blocked) throw new Error('blocked'); return stored; } },
    matchMedia: () => ({ matches: systemDark }),
  });
  return root.dataset.theme;
}

test('the first paint uses the theme the app will use', () => {
  for (const choice of ['system', 'light', 'dark', 'sepia']) for (const systemDark of [true, false]) {
    assert.equal(firstPaint(JSON.stringify(choice), systemDark), resolveTheme(asThemeChoice(choice), systemDark));
  }
  assert.equal(firstPaint(null, true), 'dark');
  assert.equal(firstPaint('{broken', false), 'light');
  assert.equal(firstPaint('"dark"', true, true), 'dark');
  assert.equal(firstPaint('"dark"', false, true), 'light');
});
