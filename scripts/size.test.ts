import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Dap } from '@app/types/dap';
import { readSize, sizeOf } from '../src/scale';
import { balanced44, readSpec } from '../src/specs';

const daps = JSON.parse(readFileSync(new URL('../../../src/data/daps.json', import.meta.url), 'utf8')) as Dap[];
const sized = (dimensions: string) => readSize({ ...daps[0], dimensions });

test('every recorded size in the database can be drawn', () => {
  assert.deepEqual(daps.filter((dap) => !sizeOf(dap)).map((dap) => `${dap.id}: ${dap.dimensions}`), []);
});

test('sides are ranked by length, and centimetres are converted', () => {
  assert.deepEqual(sized('5.4 x 12 x 1.5 cm').size, { height: 120, width: 54, depth: 15 });
  assert.deepEqual(sized('75 × 143mm × 22 mm').size, { height: 143, width: 75, depth: 22 });
  assert.deepEqual(sized('143 x 75 x 22 mm (5.6 x 3 x 0.9 in)').size, { height: 143, width: 75, depth: 22 });
});

test('a size without a unit is drawn as millimetres, and says so', () => {
  assert.equal(sized('162 x 77 x 17').problem, 'no-unit');
  assert.ok(sized('162 x 77 x 17').size);
  assert.equal(sized('162 x 77 x 17 mm').problem, null);
});

test('missing and unusable sizes are told apart, and neither is drawn', () => {
  for (const blank of ['', '  ', '-', 'N/A']) assert.deepEqual(sized(blank), { size: null, problem: 'missing' });
  for (const bad of ['143 x 75 mm', '143 mm', '0 x 75 x 22 mm', '143 x 75 x 2200 mm', '5.6 x 3 x 0.9 in', '143 x 75 x 22 inches', 'about the size of a card']) assert.deepEqual(sized(bad), { size: null, problem: 'unusable' }, bad);
});

test('a value recorded as unknown is not the same as a blank or a no', () => {
  const soc = (value: string) => readSpec('soc', { ...daps[0], soc: value });
  assert.equal(soc('').state, 'missing');
  assert.equal(soc('Unknown').state, 'unclear');
  assert.equal(soc('TBD').state, 'unclear');
  assert.equal(readSpec('dsd', { ...daps[0], dsdMax: 'Not supported' }).state, 'no');
  assert.equal(balanced44({ ...daps[0], has44mm: null }).state, 'missing');
  assert.equal(balanced44({ ...daps[0], has44mm: false }).state, 'no');
});
