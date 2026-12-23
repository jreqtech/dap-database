import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import opentype, { type Font } from 'opentype.js';
import sharp, { type OverlayOptions } from 'sharp';
import type { Dap } from '../src/types/dap';

/* The picture shown when a player's link is shared: its photo and main specs, with the site's name, logo and colors. */
const WIDTH = 1200;
const HEIGHT = 630;
const LEFT = 560;
const TEXT_WIDTH = WIDTH - LEFT - 64;
const root = new URL('../', import.meta.url);
const require = createRequire(import.meta.url);

/* Letters are drawn as outlines from the site's own typeface, so the pictures don't depend on the fonts of the machine that builds them. */
const font = (weight: 500 | 700): Font => {
  const file = readFileSync(require.resolve(`@fontsource/hanken-grotesk/files/hanken-grotesk-latin-${weight}-normal.woff`));
  return opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
};
const bold = font(700);
const medium = font(500);
const ink = '#17191d';
const quiet = '#525a64';

const draw = (value: string, face: Font, size: number, color: string, left: number, baseline: number) =>
  `<path fill="${color}" d="${face.getPath(value, left, baseline, size).toPathData(1)}"/>`;
const fits = (value: string, face: Font, size: number, width: number) => face.getAdvanceWidth(value, size) <= width;

/** One line. A value that is too long is cut at a word. */
export function shorten(value: string, face: Font, size: number, width: number): string {
  if (fits(value, face, size, width)) return value;
  const words = value.split(' ');
  while (words.length > 1) {
    words.pop();
    const shorter = `${words.join(' ').replace(/[\s,;/+(]+$/, '')}…`;
    if (fits(shorter, face, size, width)) return shorter;
  }
  return words[0];
}
function wrap(value: string, face: Font, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const word of value.split(' ')) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && fits(longer, face, size, width)) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

const background = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#f3f2ed"/>
  <rect x="40" y="40" width="${LEFT - 80}" height="${HEIGHT - 80}" rx="14" fill="#fff"/>
  <rect x="0" y="${HEIGHT - 10}" width="${WIDTH}" height="10" fill="#e5534a"/>
</svg>`);
const logo = sharp(fileURLToPath(new URL('src/assets/images/jreq-tech-logo.png', root))).resize({ height: 54 }).png().toBuffer({ resolveWithObject: true });

export interface PreviewData {
  dap: Dap;
  facts: Array<{ name: string; value: string }>;
  /** The part of the photo that holds the player, as fractions of the file. */
  photo: { x: number; y: number; w: number; h: number };
}

export async function previewImage({ dap, facts, photo }: PreviewData): Promise<Buffer> {
  const layers: OverlayOptions[] = [];
  const filename = dap.images[0]?.filename;
  if (filename) {
    const file = sharp(fileURLToPath(new URL(`public/assets/images/daps/${filename}`, root)));
    const { width, height } = await file.metadata();
    const left = Math.floor(photo.x * width);
    const top = Math.floor(photo.y * height);
    const { data, info } = await file
      .extract({ left, top, width: Math.min(width - left, Math.ceil(photo.w * width)), height: Math.min(height - top, Math.ceil(photo.h * height)) })
      .resize({ width: LEFT - 140, height: HEIGHT - 140, fit: 'inside' })
      .png({ compressionLevel: 1 })
      .toBuffer({ resolveWithObject: true });
    layers.push({ input: data, left: Math.round((LEFT - info.width) / 2), top: Math.round((HEIGHT - info.height) / 2) });
  }

  const shapes: string[] = [draw(dap.brand, bold, 34, '#2348c5', LEFT, 92)];
  const size = [72, 60, 48, 40].find((option) => {
    const lines = wrap(dap.model, bold, option, TEXT_WIDTH);
    return lines.length <= 2 && lines.every((line) => fits(line, bold, option, TEXT_WIDTH));
  }) ?? 34;
  let y = 104;
  for (const line of wrap(dap.model, bold, size, TEXT_WIDTH)) {
    y += size;
    shapes.push(draw(line, bold, size, ink, LEFT - 3, y - size * 0.1));
  }
  if (dap.variant) {
    y += 42;
    shapes.push(draw(shorten(dap.variant, medium, 32, TEXT_WIDTH), medium, 32, quiet, LEFT, y));
  }
  y += 66;
  for (const fact of facts) {
    if (y > 486) break; // Leaves room for the site's name.
    shapes.push(draw(fact.name, medium, 27, quiet, LEFT, y), draw(shorten(fact.value, bold, 27, TEXT_WIDTH - 124), bold, 27, ink, LEFT + 124, y));
    y += 46;
  }
  const mark = await logo;
  shapes.push(draw('DAP Database', bold, 34, ink, LEFT + mark.info.width + 22, 561));
  layers.push(
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">${shapes.join('')}</svg>`), left: 0, top: 0 },
    { input: mark.data, left: LEFT, top: 522 },
  );
  return sharp(background).composite(layers).jpeg({ quality: 84 }).toBuffer();
}
