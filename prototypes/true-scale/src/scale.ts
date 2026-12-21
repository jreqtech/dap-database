import type { Dap } from '@app/types/dap';
import { hasValue } from '@app/utils/formatters';
import bounds from './photo-bounds.json';

export interface Size { height: number; width: number; depth: number }
export interface PhotoBox { x: number; y: number; w: number; h: number }

/** ISO/IEC 7810 ID-1 bank card, standing on its short side. */
export const CARD: Size = { height: 85.6, width: 54, depth: 0.8 };

const photoBounds = bounds as unknown as Record<string, [number, number, number, number]>;

/** no-unit: drawn as millimetres. unusable: something is recorded, but it can't be drawn as a height, width and depth. */
export type SizeProblem = 'missing' | 'unusable' | 'no-unit' | null;
export interface SizeReading { size: Size | null; problem: SizeProblem }

const SIDE = String.raw`(\d+(?:\.\d+)?)\s*(mm|cm)?`;
const THREE_SIDES = new RegExp(String.raw`${SIDE}\s*[x×*]\s*${SIDE}\s*[x×*]\s*${SIDE}\s*(inch|in\b|")?`, 'i');
/** Outside this range, in millimetres, a side is almost certainly a typing slip or another unit. */
const PLAUSIBLE = { least: 2, most: 400 };

/**
 * Sources list dimensions in different orders, so sides are ranked by length:
 * longest is height, shortest is depth. Players are therefore always drawn upright.
 */
export function readSize(dap: Dap): SizeReading {
  if (!hasValue(dap.dimensions)) return { size: null, problem: 'missing' };
  const found = dap.dimensions.match(THREE_SIDES);
  if (!found || found[7]) return { size: null, problem: 'unusable' };
  const unit = (found[6] ?? found[4] ?? found[2])?.toLowerCase();
  const [height, width, depth] = [found[1], found[3], found[5]].map((side) => Number(side) * (unit === 'cm' ? 10 : 1)).sort((a, b) => b - a);
  if (depth < PLAUSIBLE.least || height > PLAUSIBLE.most) return { size: null, problem: 'unusable' };
  return { size: { height, width, depth }, problem: unit ? null : 'no-unit' };
}
export const sizeOf = (dap: Dap): Size | null => readSize(dap).size;

export function photoBox(dap: Dap): PhotoBox {
  const [x, y, w, h] = photoBounds[dap.images[0]?.filename ?? ''] ?? [0, 0, 1, 1];
  return { x, y, w, h };
}
