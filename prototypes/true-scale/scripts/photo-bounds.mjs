// Finds the visible part of each transparent product photo, as fractions of the full image.
// Read-only for the app: it reads public/assets and writes only prototypes/true-scale/src/photo-bounds.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = new URL('../../../', import.meta.url);
const daps = JSON.parse(readFileSync(new URL('src/data/daps.json', root), 'utf8'));
const bounds = {};
for (const file of new Set(daps.map((dap) => dap.images[0]?.filename).filter(Boolean))) {
  const path = fileURLToPath(new URL(`public/assets/images/daps/${file}`, root));
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = info.width, top = info.height, right = -1, bottom = -1;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] < 40) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  bounds[file] = right < 0
    ? [0, 0, 1, 1]
    : [left / info.width, top / info.height, (right - left + 1) / info.width, (bottom - top + 1) / info.height].map((n) => Number(n.toFixed(4)));
}
writeFileSync(new URL('../src/photo-bounds.json', import.meta.url), JSON.stringify(bounds));
console.log(`${Object.keys(bounds).length} photos measured`);
