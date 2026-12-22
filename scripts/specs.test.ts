import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { Dap } from '@app/types/dap';
import { compareGroups, compareValues, memoryCard, playerGroups, readSpec, type SpecKey, type SpecValue } from '../src/specs';

const daps = JSON.parse(readFileSync(new URL('../src/data/daps.json', import.meta.url), 'utf8')) as Dap[];
const pick = (model: string, variant = '') => daps.find((dap) => dap.model === model && dap.variant === variant)!;
const value = (text: string, state: SpecValue['state'] = 'known', list?: string[]): SpecValue => ({ text, state, list });

/** The raw fields behind each displayed spec. */
const fields: Record<SpecKey, Array<keyof Dap>> = {
  status: ['status'], year: ['releaseYear'], msrp: ['msrpUsd'], dac: ['dac'], amp: ['amp'],
  outputs: ['has25mm', 'has35mm', 'has44mm', 'has635mm'], balanced: ['balancedOutputType'],
  sePower: ['sePowerMw', 'sePowerLoad'], balPower: ['balPowerMw', 'balPowerLoad'],
  seImpedance: ['seOutputImpedanceOhm'], balImpedance: ['balOutputImpedanceOhm'],
  seVoltage: ['seOutputVoltageVrms'], balVoltage: ['balOutputVoltageVrms'], balBatteryLife: ['balBatteryLifeHours'],
  lineOut: ['lineOut'], coax: ['coaxOut'], optical: ['opticalOut'], soc: ['soc'], ram: ['ramGb'], os: ['os'],
  storage: ['storageGb'], card: ['microSd', 'storageExpansionMax'], battery: ['batteryMah'], batteryLife: ['batteryLifeHours'],
  display: ['displaySize'], weight: ['weight'], dimensions: ['dimensions'], colors: ['colors'],
  bluetooth: ['bluetooth', 'bluetoothVersion'], codecs: ['bluetoothCodecs'], wifi: ['wifi', 'wifiBands'],
  cellular: ['cellular', 'has4g', 'has5g'], usb: ['usbPort'], usbDac: ['usbDac'], pcm: ['pcmMax'], dsd: ['dsdMax'], mqa: ['mqa'], streaming: ['streamingServices'],
};
const blank = (raw: unknown) => raw === null || raw === undefined || raw === '' || (Array.isArray(raw) && !raw.length);
const numbers = (text: string) => (text.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

test('every spec on record is shown on both the player page and the comparison', () => {
  for (const groups of [playerGroups, compareGroups]) {
    const shown = new Set(groups.flatMap((group) => group.rows.map((row) => row.key)));
    const elsewhere = groups === playerGroups ? ['status', 'year', 'msrp'] : [];
    assert.deepEqual(Object.keys(fields).filter((key) => !shown.has(key) && !elsewhere.includes(key)), []);
  }
});

test('nothing recorded is shown as missing, and nothing blank is shown as recorded', () => {
  for (const dap of daps) for (const key of Object.keys(fields) as SpecKey[]) {
    const spec = readSpec(key, dap);
    const raw = fields[key].map((field) => dap[field]);
    const at = `${dap.id} ${key}: ${JSON.stringify(raw)} shown as "${spec.text}"`;
    if (spec.state === 'missing') assert.ok(raw.every((item) => blank(item) || item === false), at);
    if (raw.every(blank)) assert.ok(spec.state === 'missing' || /^No (Bluetooth|balanced output)$/.test(spec.text), at);
  }
});

test('numbers on screen are the numbers on record', () => {
  const labelled = new Set<SpecKey>(['outputs', 'cellular']); // sizes and generations live in the field names
  for (const dap of daps) for (const key of Object.keys(fields) as SpecKey[]) {
    if (labelled.has(key)) continue;
    const raw = numbers(fields[key].map((field) => dap[field]).flat().join(' '));
    const allowed = new Set([...raw, ...(key === 'ram' || key === 'storage' ? raw.map((item) => item * 1000) : [])]);
    const spec = readSpec(key, dap);
    for (const item of numbers(`${spec.text} ${spec.hint ?? ''}`)) assert.ok(allowed.has(item), `${dap.id} ${key}: ${item} is not in ${JSON.stringify(raw)}`);
    if (spec.state === 'known') for (const item of raw) if (item) assert.ok(numbers(spec.text).some((shown) => shown === item || shown === item * 1000), `${dap.id} ${key}: ${item} is dropped from "${spec.text}"`);
  }
});

test('unusual records keep their meaning', () => {
  assert.equal(readSpec('weight', pick('AP30')).text, '56 g / 80 g');
  assert.equal(readSpec('weight', pick('N8iii')).text, '580 g +/-10 g');
  assert.equal(readSpec('weight', pick('M30 Pro')).text, '3 kg');
  assert.equal(readSpec('weight', pick('DAP Neo')).text, '≤75 g');
  assert.equal(readSpec('sePower', pick('DAP Neo')).text, '129 mW, load not listed');
  assert.equal(readSpec('sePower', pick('NW-ZX507')).text.endsWith('at 16 ohms (US, High Gain)'), true);
  assert.equal(readSpec('dimensions', pick('NW-ZX100')).text, '5.4 x 12 x 1.5 cm');
  assert.equal(readSpec('storage', pick('R3')).state, 'no');
  assert.equal(readSpec('dac', pick('V3-D')).state, 'no');
  assert.equal(readSpec('outputs', pick('V3-D')).state, 'no');
  assert.equal(readSpec('outputs', pick('N6ii', 'Platform') ?? pick('N6ii Platform')).state, 'missing');
  assert.equal(readSpec('dsd', pick('NW-ZX1')).text, 'Not supported');
  assert.equal(readSpec('bluetooth', { ...pick('RS8'), bluetooth: false }).state, 'unclear'); // No, with a version listed
  assert.equal(memoryCard(pick('PAW Gold Touch')).text, 'Up to 2 TB, not microSD');
  assert.equal(memoryCard(pick('PAW Pico')).state, 'no');
});

test('missing and unclear values never count as a difference', () => {
  assert.equal(compareValues([value('4 GB'), value('Not listed', 'missing')]), 'incomplete');
  assert.equal(compareValues([value('4 GB'), value('?', 'unclear'), value('4 GB')]), 'incomplete');
  assert.equal(compareValues([value('4 GB'), value('Not listed', 'missing'), value('8 GB')]), 'differs');
  assert.equal(compareValues([value('No', 'no'), value('5.0')]), 'differs');
  assert.equal(compareValues([value('No', 'no'), value('None', 'no')]), 'same');
  assert.equal(compareValues([value('Not listed', 'missing'), value('Not listed', 'missing')]), 'incomplete');
  assert.equal(compareValues([value('', 'known', ['SBC', 'AAC']), value('', 'known', ['AAC', 'SBC'])]), 'same');
  assert.equal(compareValues([value('USB-C'), value('USB Type-C')]), 'same');
});
