import type { Dap } from '@app/types/dap';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { outputsShort, playerGroups, readSpec, type SpecValue } from './specs';

/* What search results, browser tabs and link previews say about a player. Only recorded values are used. */
export const playerTitle = (dap: Dap) => `${dapDisplayName(dap)} specs · DAP Database`;

const known = (value: SpecValue, format = (text: string) => text) => (value.state === 'known' ? format(value.text) : '');
const LIMIT = 160;
export function playerDescription(dap: Dap): string {
  const facts = [
    known(readSpec('dac', dap), (text) => `DAC ${text}`),
    known(outputsShort(dap), (text) => `outputs ${text}`),
    known(readSpec('os', dap)),
    known(readSpec('battery', dap), (text) => `${text} battery`),
    known(readSpec('msrp', dap), (text) => `${text} list price`),
    known(readSpec('year', dap), (text) => `released ${text}`),
  ].filter(Boolean);
  const start = `${dapDisplayName(dap)} specs`;
  let text = '';
  for (const fact of facts) {
    const longer = `${text ? `${text}, ` : `${start}: `}${fact}`;
    if (longer.length < LIMIT) text = longer;
  }
  return `${text || `${start}, source link and verification status in DAP Database`}.`;
}

/** Every recorded spec, as plain label and value pairs. */
export function recordedSpecs(dap: Dap): Array<{ name: string; value: string }> {
  return playerGroups.flatMap((group) => group.rows)
    .map((row) => ({ name: row.label, spec: row.read(dap) }))
    .filter(({ spec }) => spec.state === 'known')
    .map(({ name, spec }) => ({ name, value: spec.text }));
}

/** The few lines shown on a shared link's picture. */
export function previewFacts(dap: Dap): Array<{ name: string; value: string }> {
  return ([['DAC', readSpec('dac', dap)], ['Outputs', outputsShort(dap)], ['System', readSpec('os', dap)], ['Battery', readSpec('battery', dap)]] as const)
    .filter(([, spec]) => spec.state === 'known')
    .map(([name, spec]) => ({ name, value: spec.text }));
}
