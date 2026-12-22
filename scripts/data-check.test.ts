import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Dap } from '../src/types/dap';
import { findChecksDue, findProblems, withoutIgnored } from './data-check';
import { daysSinceChecked } from '../src/utils/lastVerified';

const daps = JSON.parse(readFileSync(new URL('../src/data/daps.json', import.meta.url), 'utf8')) as Dap[];
const base = daps.find((dap) => dap.model === 'M21')!;
const today = new Date('2026-12-22T12:00:00Z');

test('a consistent record has no problems', () => {
  assert.deepEqual(findProblems([base]), []);
});

test('contradictions are reported', () => {
  const problems = (changes: Partial<Dap>) => findProblems([{ ...base, ...changes }]).map((item) => item.problem);
  assert.match(problems({ has44mm: false, has25mm: false, balancedOutputType: '' }).join(), /no balanced output/);
  assert.match(problems({ balPowerMw: 10 }).join(), /lower than single-ended/);
  assert.match(problems({ bluetooth: false }).join(), /Bluetooth is No/);
  assert.match(problems({ releaseYear: 2015 }).join(), /came out in/);
  assert.match(problems({ balBatteryLifeHours: '40' }).join(), /longer than the main figure/);
});

test('old and missing source checks are listed for current players only', () => {
  const players = [
    { ...base, lastVerified: '2026-12-01' },
    { ...base, model: 'Old', lastVerified: '2025-06-01' },
    { ...base, model: 'Never', lastVerified: '' },
    { ...base, model: 'Gone', status: 'Discontinued', lastVerified: '' },
  ];
  const due = findChecksDue(players, today);
  assert.deepEqual(due.old.map((item) => item.player), ['FiiO Old']);
  assert.deepEqual(due.never, ['FiiO Never']);
});

test('days since a check', () => {
  assert.equal(daysSinceChecked('2026-12-21', today), 1);
  assert.equal(daysSinceChecked('', today), null);
});

test('checked findings can be ignored', () => {
  const found = [{ player: 'A', problem: 'x' }, { player: 'B', problem: 'x' }];
  assert.deepEqual(withoutIgnored(found, [{ player: 'A', problem: 'x' }]), [{ player: 'B', problem: 'x' }]);
});
