import assert from 'node:assert/strict';
import test from 'node:test';
import { parseLastVerified } from '../src/utils/lastVerified';

const today = new Date('2026-12-22T12:00:00Z');
const parse = (date: string, source: string) => parseLastVerified(date, source, 'Example Player', today);

test('a blank pair is allowed', () => {
  assert.deepEqual(parse('', ''), { date: '', source: '' });
});

test('a real date with a source is kept', () => {
  assert.deepEqual(parse(' 2026-12-22 ', 'https://example.com/specs'), { date: '2026-12-22', source: 'https://example.com/specs' });
});

test('malformed, impossible and future dates stop the build', () => {
  assert.throws(() => parse('22/12/2026', 'https://example.com'), /YYYY-MM-DD/);
  assert.throws(() => parse('2026-02-30', 'https://example.com'), /YYYY-MM-DD/);
  assert.throws(() => parse('2026-12-23', 'https://example.com'), /future/);
});

test('a date and its source come together', () => {
  assert.throws(() => parse('2026-12-22', ''), /source URL/);
  assert.throws(() => parse('2026-12-22', 'the manual'), /source URL/);
  assert.throws(() => parse('', 'https://example.com'), /needs a last_verified date/);
});
