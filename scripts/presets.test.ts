import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanPresets, MAX_SAVED, savePreset } from '../src/presets';

const known = (ids: unknown) => (Array.isArray(ids) ? ids.filter((id) => ['image', 'model', 'dac', 'os'].includes(id)) : []);
const builtIn = ['Overview', 'Audio'];

test('a preset keeps its name and column order', () => {
  const result = savePreset([], '  My  set ', ['image', 'model', 'dac'], builtIn);
  assert.deepEqual(result, { list: [{ name: 'My set', columns: ['image', 'model', 'dac'] }], error: '' });
});

test('saving under the same name replaces the preset in place', () => {
  const list = [{ name: 'One', columns: ['image'] }, { name: 'Two', columns: ['image'] }];
  assert.deepEqual(savePreset(list, 'one', ['model'], builtIn).list, [{ name: 'one', columns: ['model'] }, list[1]]);
});

test('empty names, built-in names and a full list are refused with a reason', () => {
  const full = Array.from({ length: MAX_SAVED }, (_, index) => ({ name: `Set ${index}`, columns: ['model'] }));
  for (const [list, name] of [[[], '  '], [[], 'audio'], [full, 'Another']] as const) {
    const result = savePreset([...list], name, ['model'], builtIn);
    assert.deepEqual(result.list, list);
    assert.ok(result.error);
  }
  assert.equal(savePreset(full, 'Set 1', ['dac'], builtIn).error, '');
});

test('damaged stored presets are dropped and unknown columns are removed', () => {
  assert.deepEqual(cleanPresets('x', known), []);
  assert.deepEqual(cleanPresets([null, { name: 5 }, { name: 'Empty', columns: ['gone'] }, { name: 'Good', columns: ['model', 'gone', 'os'] }, { name: 'good', columns: ['dac'] }], known), [{ name: 'Good', columns: ['model', 'os'] }]);
});
