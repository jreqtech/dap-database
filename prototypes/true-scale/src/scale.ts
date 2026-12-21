import type { Dap } from '@app/types/dap';
import bounds from './photo-bounds.json';

export interface Size { height: number; width: number; depth: number }
export interface PhotoBox { x: number; y: number; w: number; h: number }

/** ISO/IEC 7810 ID-1 bank card, standing on its short side. */
export const CARD: Size = { height: 85.6, width: 54, depth: 0.8 };

const photoBounds = bounds as unknown as Record<string, [number, number, number, number]>;

/**
 * Sources list dimensions in different orders, so sides are ranked by length:
 * longest is height, shortest is depth. Players are therefore always drawn upright.
 */
export function sizeOf(dap: Dap): Size | null {
  const sides = (dap.dimensions.match(/\d+(?:\.\d+)?/g) ?? []).slice(0, 3).map(Number);
  if (sides.length < 3) return null;
  const unit = /\bcm\b/i.test(dap.dimensions) ? 10 : 1;
  const [height, width, depth] = sides.map((side) => side * unit).sort((a, b) => b - a);
  return { height, width, depth };
}

export function photoBox(dap: Dap): PhotoBox {
  const [x, y, w, h] = photoBounds[dap.images[0]?.filename ?? ''] ?? [0, 0, 1, 1];
  return { x, y, w, h };
}
