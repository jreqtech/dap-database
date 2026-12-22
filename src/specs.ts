import type { Dap, MixedSpecValue } from '@app/types/dap';
import { formatCompactPrice, hasValue } from '@app/utils/formatters';
import { displaySizeValue, gbValue, hoursValue } from '@app/utils/dapSpecs';

/**
 * What the database says about one spec of one player.
 * known: a recorded value. no: recorded as absent or unsupported.
 * missing: nothing recorded. unclear: the record says unknown, is marked uncertain, or contradicts itself.
 */
export type SpecState = 'known' | 'no' | 'missing' | 'unclear';
export interface SpecValue { text: string; state: SpecState; hint?: string; list?: string[] }
export interface SpecRow { key: string; label: string; read: (dap: Dap) => SpecValue }
export interface SpecGroup { key: string; label: string; rows: SpecRow[] }

const known = (text: string, extra: Partial<SpecValue> = {}): SpecValue => ({ text, state: 'known', ...extra });
const no = (text = 'No'): SpecValue => ({ text, state: 'no' });
const missing = (): SpecValue => ({ text: 'Not listed', state: 'missing' });
const unclear = (text: string, hint: string): SpecValue => ({ text, state: 'unclear', hint });

const isNone = (value: unknown) => /^(none|no|false|not supported|unsupported)$/i.test(String(value ?? '').trim());
/** Someone looked and could not tell. That says more than a blank does. */
const isUnknown = (value: unknown) => /^(unknown|tbd|tba|unconfirmed)$/i.test(String(value ?? '').trim());
const spaced = (value: string) => value.trim()
  .replace(/(\d)\s*(mm|cm|kHz|MHz|GHz|mW|GB|TB|MB|kg|g)\b/g, '$1 $2')
  .replace(/(?<!\+)\s*\/\s*/g, ' / ')
  .replace(/\s+/g, ' ');

function text(value: MixedSpecValue | undefined, none = 'None', format: (raw: string) => string = (raw) => raw): SpecValue {
  if (isUnknown(value)) return unclear('Unknown', 'Recorded as unknown or not confirmed.');
  if (!hasValue(value)) return missing();
  const raw = String(value).trim();
  return isNone(raw) ? no(none) : known(format(raw));
}
const flag = (value: boolean | null, yes = 'Yes') => (value === null ? missing() : value ? known(yes) : no());
function list(values: string[], none = 'None'): SpecValue {
  const items = values.filter((value) => !isNone(value));
  if (items.length) return known(items.join(', '), { list: items });
  return values.length ? no(none) : missing();
}
const ohms = (value: string) => value.trim().replace(/\s*Ω/gu, ' ohms').replace(/^([\d.]+)$/, '$1 ohms');
const vrms = (value: string) => `${value.trim()} Vrms`;

/* Outputs */
export interface Port { size: number; label: string }
const isBalanced = (dap: Dap, size: string) => dap.balancedOutputType.includes(size);
export function headphonePorts(dap: Dap): Port[] {
  return [
    { size: 3.5, on: dap.has35mm, balanced: isBalanced(dap, '3.5mm balanced') },
    { size: 2.5, on: dap.has25mm, balanced: isBalanced(dap, '2.5') },
    { size: 4.4, on: dap.has44mm, balanced: isBalanced(dap, '4.4') },
    { size: 6.35, on: dap.has635mm, balanced: false },
  ].filter((port) => port.on).map(({ size, balanced }) => ({ size, label: balanced ? 'balanced' : 'standard' }));
}
const portsRecorded = (dap: Dap) => [dap.has25mm, dap.has35mm, dap.has44mm, dap.has635mm].every((value) => value !== null);
export function headphoneOutputs(dap: Dap): SpecValue {
  const ports = headphonePorts(dap);
  if (ports.length) return known(ports.map((port) => `${port.size} mm ${port.label}`).join(', '), { list: ports.map((port) => `${port.size} ${port.label}`) });
  return portsRecorded(dap) ? no('No headphone output') : missing();
}
/** Short form for a catalog card: "3.5 + 4.4 mm". */
export function outputsShort(dap: Dap): SpecValue {
  const full = headphoneOutputs(dap);
  return full.state === 'known' ? known(`${headphonePorts(dap).map((port) => port.size).join(' + ')} mm`) : full.state === 'missing' ? { ...full, text: 'Outputs not listed' } : full;
}
export const balanced44 = (dap: Dap) => flag(dap.has44mm);
const hasNoBalanced = (dap: Dap) => portsRecorded(dap) && !dap.has25mm && !dap.has44mm && !dap.balancedOutputType.trim();
const balancedOutput = (dap: Dap) => (hasNoBalanced(dap) ? no('No balanced output') : text(dap.balancedOutputType, 'None', spaced));

function power(value: MixedSpecValue, load: string): SpecValue {
  if (!hasValue(value)) return missing();
  const amount = typeof value === 'number' ? `${value.toLocaleString('en-US')} mW` : spaced(value!);
  // A figure without its load is still a recorded figure, so it is shown and labelled.
  return hasValue(load) ? known(`${amount} at ${ohms(load)}`) : known(`${amount}, load not listed`);
}
const balancedOnly = (dap: Dap, value: SpecValue) => (value.state === 'missing' && hasNoBalanced(dap) ? no('No balanced output') : value);

/* Memory */
const storage = (dap: Dap) => (dap.storageGb === 0 ? no('None built in') : text(dap.storageGb, 'None built in', () => gbValue(dap.storageGb)));
export function memoryCard(dap: Dap): SpecValue {
  const max = dap.storageExpansionMax.trim();
  const limit = isNone(max) ? '' : spaced(max);
  if (!limit) return dap.microSd === null ? (max ? no('No card slot') : missing()) : dap.microSd ? known('microSD, limit not listed') : no('No card slot');
  // microSD is recorded as No but a card limit exists: the slot takes another kind of card.
  if (dap.microSd === false) return known(`Up to ${limit}, not microSD`);
  if (!/\d\s*(GB|TB)/i.test(limit)) return known(limit);
  if (/\bsd\b|microsd/i.test(limit)) return known(`Up to ${limit}`);
  return known(/^(under|less than|below)\b/i.test(limit) ? `microSD ${limit}` : `microSD up to ${limit}`);
}

/* Wireless */
function wireless(on: boolean | null, detail: string, unlisted: string): SpecValue {
  const value = hasValue(detail) ? spaced(detail) : '';
  if (on === false && value) return unclear('Unclear', `Recorded as No, but ${value} is also listed.`);
  if (on === null) return value ? known(value) : missing();
  return on ? known(value || `Yes, ${unlisted} not listed`) : no();
}
function cellular(dap: Dap): SpecValue {
  const bands = [dap.has4g && '4G', dap.has5g && '5G'].filter((band): band is string => Boolean(band));
  return bands.length ? known(bands.join(', '), { list: bands }) : flag(dap.cellular);
}
const codecs = (dap: Dap) => {
  const value = list(dap.bluetoothCodecs);
  return value.state === 'missing' && dap.bluetooth === false && !hasValue(dap.bluetoothVersion) ? no('No Bluetooth') : value;
};

/* Body */
function weight(dap: Dap): SpecValue {
  const raw = dap.weight.trim();
  if (!hasValue(raw)) return missing();
  if (raw.startsWith('?')) return unclear(spaced(raw), 'Recorded with a question mark. See the notes.');
  return known(/^\d+(\.\d+)?$/.test(raw) ? `${raw} g` : spaced(raw));
}
function dimensions(dap: Dap): SpecValue {
  const value = text(dap.dimensions, 'None', spaced);
  return value.state === 'known' && !/mm|cm/.test(value.text) ? { ...value, hint: 'No unit recorded. Drawn as millimetres.' } : value;
}

const rows = {
  status: { label: 'Availability', read: (dap) => text(dap.status) },
  year: { label: 'Released', read: (dap) => text(dap.releaseYear) },
  msrp: { label: 'List price (MSRP)', read: (dap) => text(dap.msrpUsd, 'None', () => formatCompactPrice(dap.msrpUsd)) },
  dac: { label: 'DAC', read: (dap) => text(dap.dac, 'No built-in DAC') },
  amp: { label: 'Amplifier', read: (dap) => text(dap.amp) },
  outputs: { label: 'Headphone outputs', read: headphoneOutputs },
  balanced: { label: 'Balanced connector', read: balancedOutput },
  sePower: { label: 'Power, single-ended', read: (dap) => power(dap.sePowerMw, dap.sePowerLoad) },
  balPower: { label: 'Power, balanced', read: (dap) => balancedOnly(dap, power(dap.balPowerMw, dap.balPowerLoad)) },
  seImpedance: { label: 'Output impedance, single-ended', read: (dap) => text(dap.seOutputImpedanceOhm, 'None', ohms) },
  balImpedance: { label: 'Output impedance, balanced', read: (dap) => balancedOnly(dap, text(dap.balOutputImpedanceOhm, 'None', ohms)) },
  seVoltage: { label: 'Output voltage, single-ended', read: (dap) => text(dap.seOutputVoltageVrms, 'None', vrms) },
  balVoltage: { label: 'Output voltage, balanced', read: (dap) => balancedOnly(dap, text(dap.balOutputVoltageVrms, 'None', vrms)) },
  lineOut: { label: 'Line output', read: (dap) => flag(dap.lineOut) },
  coax: { label: 'Coaxial digital output', read: (dap) => flag(dap.coaxOut) },
  optical: { label: 'Optical digital output', read: (dap) => flag(dap.opticalOut) },
  soc: { label: 'Processor', read: (dap) => text(dap.soc) },
  ram: { label: 'RAM', read: (dap) => text(dap.ramGb, 'None', () => gbValue(dap.ramGb)) },
  os: { label: 'System', read: (dap) => text(dap.os) },
  storage: { label: 'Built-in storage', read: storage },
  card: { label: 'Memory card', read: memoryCard },
  battery: { label: 'Battery', read: (dap) => text(dap.batteryMah, 'None', (raw) => (typeof dap.batteryMah === 'number' ? `${dap.batteryMah.toLocaleString('en-US')} mAh` : raw)) },
  batteryLife: { label: 'Battery life', read: (dap) => text(dap.batteryLifeHours, 'None', () => hoursValue(dap.batteryLifeHours)) },
  balBatteryLife: { label: 'Battery life, balanced', read: (dap) => balancedOnly(dap, text(dap.balBatteryLifeHours, 'None', () => hoursValue(dap.balBatteryLifeHours))) },
  display: { label: 'Display', read: (dap) => text(dap.displaySize, 'No display', () => spaced(displaySizeValue(dap.displaySize))) },
  weight: { label: 'Weight', read: weight },
  dimensions: { label: 'Dimensions', read: dimensions },
  colors: { label: 'Colors', read: (dap) => list(dap.colors) },
  bluetooth: { label: 'Bluetooth', read: (dap) => wireless(dap.bluetooth, dap.bluetoothVersion, 'version') },
  codecs: { label: 'Bluetooth codecs', read: codecs },
  wifi: { label: 'Wi-Fi', read: (dap) => wireless(dap.wifi, dap.wifiBands, 'bands') },
  cellular: { label: 'Cellular', read: cellular },
  usb: { label: 'USB port', read: (dap) => text(dap.usbPort) },
  usbDac: { label: 'Works as a USB DAC', read: (dap) => flag(dap.usbDac) },
  pcm: { label: 'PCM, highest', read: (dap) => text(dap.pcmMax, 'None', spaced) },
  dsd: { label: 'DSD, highest', read: (dap) => text(dap.dsdMax, 'Not supported', spaced) },
  mqa: { label: 'MQA', read: (dap) => flag(dap.mqa) },
  streaming: { label: 'Streaming', read: (dap) => list(dap.streamingServices) },
} satisfies Record<string, { label: string; read: (dap: Dap) => SpecValue }>;

export type SpecKey = keyof typeof rows;
const group = (key: string, label: string, keys: SpecKey[]): SpecGroup => ({ key, label, rows: keys.map((id) => ({ key: id, ...rows[id] })) });
export const readSpec = (key: SpecKey, dap: Dap): SpecValue => rows[key].read(dap);

const sound: SpecKey[] = ['dac', 'amp', 'outputs', 'balanced', 'sePower', 'balPower', 'seVoltage', 'balVoltage', 'seImpedance', 'balImpedance', 'lineOut', 'coax', 'optical'];
const wirelessKeys: SpecKey[] = ['bluetooth', 'codecs', 'wifi', 'cellular', 'usb', 'usbDac'];
const formats: SpecKey[] = ['pcm', 'dsd', 'mqa', 'streaming'];
const system: SpecKey[] = ['os', 'soc', 'ram', 'storage', 'card'];
const batteryKeys: SpecKey[] = ['battery', 'batteryLife', 'balBatteryLife'];
const body: SpecKey[] = ['display', 'weight', 'dimensions', 'colors'];

export const playerGroups: SpecGroup[] = [
  group('audio', 'Audio', sound),
  group('hardware', 'Hardware', [...system, ...batteryKeys, ...body]),
  group('connections', 'Connections and formats', [...wirelessKeys, ...formats]),
];
export const compareGroups: SpecGroup[] = [
  group('overview', 'Overview', ['msrp', 'year', 'status']),
  group('audio', 'Audio and outputs', sound),
  group('system', 'System and storage', system),
  group('battery', 'Battery', batteryKeys),
  group('connections', 'Connections', wirelessKeys),
  group('formats', 'Formats and streaming', formats),
  group('body', 'Body', body),
];

/* Comparing */
const key = (value: string) => value.toLowerCase()
  .replace(/usb type-c|type-c usb|^type-c/g, 'usb-c')
  .replace(/micro usb/g, 'micro-usb')
  .replace(/(\d)\.0\b/g, '$1')
  .replace(/[\s,]+/g, ' ')
  .trim();
const comparable = (value: SpecValue) => (value.state === 'no' ? 'no' : value.list ? [...new Set(value.list.map(key))].sort().join('|') : key(value.text));
export type RowResult = 'same' | 'differs' | 'incomplete';
/** A blank is not a difference. Two recorded values must disagree, otherwise the row can't be judged. */
export function compareValues(values: SpecValue[]): RowResult {
  const recorded = values.filter((value) => value.state === 'known' || value.state === 'no');
  if (new Set(recorded.map(comparable)).size > 1) return 'differs';
  return recorded.length === values.length ? 'same' : 'incomplete';
}

/* Sources. The status is inferred from the notes, so the wording claims no more than the status does. */
export interface SourceInfo { title: string; detail: string; level: 'official' | 'other' | 'partial' }
export function sourceInfo(dap: Dap): SourceInfo {
  const status = dap.verificationStatus.toLowerCase();
  if (!status.trim() || status.includes('needs source')) return { level: 'partial', title: 'Not checked yet', detail: 'This entry still needs a reliable source.' };
  if (status.includes('partial')) return { level: 'partial', title: 'Partly checked', detail: 'Some specs are confirmed. Others still need a better source.' };
  if (status.includes('screenshot')) return { level: 'official', title: 'Checked against the maker’s specs', detail: 'Confirmed from a screenshot of the maker’s specifications.' };
  if (status.includes('official')) return { level: 'official', title: 'Checked against the maker’s specs', detail: 'Confirmed from the maker’s product page or documents.' };
  if (status.includes('review')) return { level: 'other', title: 'Checked against reviews or other sources', detail: 'Not confirmed from the maker alone. The notes say what was used.' };
  if (status.includes('retail')) return { level: 'other', title: 'Checked against a shop or web page', detail: 'Not confirmed from the maker. The notes say what was used.' };
  return { level: 'other', title: 'Checked against a web page', detail: 'Not confirmed from the maker. The notes say what was used.' };
}
export const siteName = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
};
