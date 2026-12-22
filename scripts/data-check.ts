import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Dap } from '../src/types/dap';
import { daysSinceChecked, STALE_AFTER_DAYS } from '../src/utils/lastVerified';

/**
 * Weekly data check. Reads the generated daps.json, so run `npm run generate:data` first.
 * Finds records that contradict themselves or look out of range, and current players whose
 * source check is missing or old. It never edits the database; it writes tmp/data-check-report.md.
 */

export interface Finding {
  player: string;
  problem: string;
}

/** Findings someone has checked and found correct. Each entry in data-check-ignore.json gives its reason. */
export function withoutIgnored(found: Finding[], ignored: Finding[]): Finding[] {
  return found.filter((item) => !ignored.some((skip) => skip.player === item.player && skip.problem === item.problem));
}

const name = (dap: Dap) => [dap.brand, dap.model, dap.variant].filter(Boolean).join(' ');
const num = (value: unknown) => {
  const match = String(value ?? '').match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
};
const hasBalanced = (dap: Dap) => dap.has25mm === true || dap.has44mm === true || /2\.5|4\.4|balanced/i.test(dap.balancedOutputType);
const isCurrent = (dap: Dap) => ['active', 'upcoming'].includes(dap.status.toLowerCase());

/** First year each Bluetooth and Android version shipped. A player can't be older than its own software. */
const bluetoothYear: Record<string, number> = { '4.0': 2010, '4.1': 2014, '4.2': 2015, '5.0': 2017, '5.1': 2019, '5.2': 2020, '5.3': 2021, '5.4': 2023 };
const androidYear: Record<string, number> = { '5': 2014, '6': 2015, '7': 2016, '8': 2017, '9': 2018, '10': 2019, '11': 2020, '12': 2021, '13': 2022, '14': 2023, '15': 2024 };

/** Records that contradict themselves or fall outside believable ranges. */
export function findProblems(daps: Dap[], imageExists: (file: string) => boolean = () => true): Finding[] {
  const found: Finding[] = [];
  const flag = (dap: Dap, problem: string) => found.push({ player: name(dap), problem });
  const ids = new Map<string, number>();

  for (const dap of daps) {
    ids.set(dap.id, (ids.get(dap.id) ?? 0) + 1);
    const year = num(dap.releaseYear);
    const se = num(dap.sePowerMw);
    const bal = num(dap.balPowerMw);

    if (!hasBalanced(dap)) {
      if (bal) flag(dap, `Balanced power (${dap.balPowerMw} mW) but no balanced output`);
      if (dap.balOutputVoltageVrms) flag(dap, `Balanced output voltage (${dap.balOutputVoltageVrms} Vrms) but no balanced output`);
      if (dap.balBatteryLifeHours) flag(dap, `Balanced battery life (${dap.balBatteryLifeHours} h) but no balanced output`);
    }
    if (se && bal && bal < se) flag(dap, `Balanced power (${bal} mW) is lower than single-ended (${se} mW)`);
    for (const power of [se, bal]) if (power && (power < 1 || power > 6000)) flag(dap, `Power of ${power} mW is out of range`);

    const seHours = num(dap.batteryLifeHours);
    const balHours = num(dap.balBatteryLifeHours);
    if (seHours && (seHours < 3 || seHours > 120)) flag(dap, `Battery life of ${dap.batteryLifeHours} h is out of range`);
    if (seHours && balHours && balHours > seHours) flag(dap, `Balanced battery life (${balHours} h) is longer than the main figure (${seHours} h)`);

    if (dap.bluetooth === false && (dap.bluetoothVersion || dap.bluetoothCodecs.some((codec) => codec !== 'None'))) flag(dap, 'Bluetooth is No, but a version or codecs are listed');
    if (dap.wifi === false && dap.wifiBands && dap.wifiBands !== 'None') flag(dap, 'Wi-Fi is No, but bands are listed');
    if (dap.microSd === false && /^\d/.test(dap.storageExpansionMax) && !/full-size SD/i.test(dap.notes)) flag(dap, 'microSD is No, but a card size is listed');

    const firstBluetooth = bluetoothYear[dap.bluetoothVersion];
    if (year && firstBluetooth && year < firstBluetooth) flag(dap, `Bluetooth ${dap.bluetoothVersion} came out in ${firstBluetooth}, after the ${year} release year`);
    const android = dap.os.match(/Android (\d+)/)?.[1];
    if (year && android && androidYear[android] && year < androidYear[android]) flag(dap, `Android ${android} came out in ${androidYear[android]}, after the ${year} release year`);
    if (year && dap.status === 'Upcoming' && year < new Date().getUTCFullYear()) flag(dap, `Marked Upcoming, but released in ${year}`);

    const weight = num(dap.weight);
    if (weight && (weight < 15 || weight > 1500) && !/kg/i.test(dap.weight)) flag(dap, `Weight of ${dap.weight} is out of range`);
    for (const [label, value] of [['MSRP', dap.msrpUsd], ['RAM', dap.ramGb], ['Battery', dap.batteryMah]] as const) {
      if (typeof value === 'string' && !/^[\d.]+(\/[\d.]+)*$/.test(value)) flag(dap, `${label} is not a number: "${value}"`);
    }
    for (const image of dap.images) if (image.filename && !imageExists(image.filename)) flag(dap, `Image file ${image.filename} is missing`);
  }

  for (const [id, count] of ids) if (count > 1) found.push({ player: id, problem: `${count} rows share this id` });
  return found;
}

/** Current players with no source check, or one older than STALE_AFTER_DAYS. */
export function findChecksDue(daps: Dap[], today = new Date()): { never: string[]; old: Finding[] } {
  const current = daps.filter(isCurrent);
  const never = current.filter((dap) => !dap.lastVerified).map(name);
  const old = current.flatMap((dap) => {
    const days = daysSinceChecked(dap.lastVerified, today);
    return days !== null && days > STALE_AFTER_DAYS ? [{ player: name(dap), problem: `last checked ${dap.lastVerified} against ${dap.lastVerifiedSource}` }] : [];
  });
  return { never, old };
}

export function report(problems: Finding[], due: ReturnType<typeof findChecksDue>, total: number): string {
  const lines = [
    '# Data check',
    '',
    `Checked ${total} players. This report changes nothing; fix rows in \`src/data/daps.csv\` and run \`npm run generate:data\`. If a record is correct after all, add it to \`scripts/data-check-ignore.json\` with the reason.`,
    '',
    `## Records to fix (${problems.length})`,
    '',
    ...(problems.length ? problems.map((item) => `- **${item.player}**: ${item.problem}`) : ['None.']),
    '',
    `## Current players to check against their source again (${due.old.length})`,
    '',
    `Their last check is more than ${STALE_AFTER_DAYS} days old. After checking, update \`last_verified\` and \`last_verified_source\`.`,
    '',
    ...(due.old.length ? due.old.map((item) => `- **${item.player}**: ${item.problem}`) : ['None.']),
    '',
    `## Current players never checked against a source (${due.never.length})`,
    '',
    due.never.length ? due.never.join(', ') : 'None.',
    '',
  ];
  return lines.join('\n');
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const daps = JSON.parse(readFileSync(resolve(root, 'src/data/daps.json'), 'utf8')) as Dap[];
  const ignored = JSON.parse(readFileSync(resolve(root, 'scripts/data-check-ignore.json'), 'utf8')) as Finding[];
  const problems = withoutIgnored(findProblems(daps, (file) => existsSync(resolve(root, 'public/assets/images/daps', file))), ignored);
  const due = findChecksDue(daps);
  mkdirSync(resolve(root, 'tmp'), { recursive: true });
  writeFileSync(resolve(root, 'tmp/data-check-report.md'), report(problems, due, daps.length));
  const findings = problems.length + due.old.length + due.never.length;
  console.log(`${problems.length} records to fix, ${due.old.length} checks out of date, ${due.never.length} current players never checked. Report: tmp/data-check-report.md`);
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `has_findings=${findings > 0}\n`, { flag: 'a' });
}
