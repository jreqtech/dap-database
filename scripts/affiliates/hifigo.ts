import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendLink, csvCells, editCsvCells } from './csv-edit';

/**
 * Finds HiFiGo product pages for players in the database and checks the HiFiGo links already there.
 *
 * HiFiGo runs on Shopify, which publishes its catalog as JSON. The script reads the whole catalog
 * (HiFiGo's player collection misses many players), skips accessories, matches products to database rows by brand and model, and writes a report. With --write
 * it adds the confident matches to daps.csv as plain links; the affiliate code is added when the
 * site data is generated (src/data/affiliates.json), so it never has to be typed into the CSV.
 *
 *   npm run affiliates:hifigo                  report only (tmp/hifigo-links-report.md)
 *   npm run affiliates:hifigo -- --write       also add confident matches to daps.csv
 *   npm run affiliates:hifigo -- --prune       also remove HiFiGo links that return 404
 *   npm run affiliates:hifigo -- --catalog f   use a saved products.json instead of fetching
 */

const STORE = 'https://hifigo.com';
const CATALOG = `${STORE}/products.json`;
const LABEL = 'HiFiGo';
const USER_AGENT = 'DAP Database link check (+https://github.com/jreqtech/dap-database)';

export interface ShopifyProduct {
  title: string;
  handle: string;
  vendor?: string;
  product_type?: string;
  variants?: Array<{ available?: boolean }>;
}

export interface Row {
  index: number;
  brand: string;
  model: string;
  variant: string;
  buyLinks: string;
  officialStoreUrl: string;
}

export interface Match {
  row: Row;
  product: ShopifyProduct;
  url: string;
  confident: boolean;
  reason: string;
}

export interface LinkCheck {
  row: Row;
  url: string;
  state: 'ok' | 'sold-out' | 'missing' | 'error';
}

const NOT_A_PLAYER = /\b(open box|refurbished|demo|speaker|case|cover|leather|protector|film|tempered|glass|skin|bag|pouch|cable|strap|adapter|dongle|earphones?|iems?|headphones?|tips|stand|dock|charger)\b/;
// A title word right after the model that makes it a different model, e.g. "M11 Plus" is not "M11".
const MODEL_SUFFIX = /^(plus|pro|max|mini|ultra|lite|le|ltd|ii|iii|iv|mk\d*|mkii|mkiii|s|se|x|\d+(th)?|gen|edition|special|titanium|ti|cu|ss|al)$/;

export function normalize(value: string): string {
  return ` ${value.toLowerCase().replace(/&/g, ' ').replace(/\+/g, ' plus ').replace(/\band\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

function hasPhrase(text: string, phrase: string): boolean {
  return text.includes(normalize(phrase));
}

/** The word in the title right after the model, if any. */
function wordAfter(title: string, model: string): string {
  const at = title.indexOf(normalize(model));
  if (at === -1) return '';
  return title.slice(at + normalize(model).length).trim().split(' ')[0] ?? '';
}

export function isHifigoUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return hostname === 'hifigo.com' || hostname.endsWith('.hifigo.com');
  } catch {
    return false;
  }
}

export function handleOf(url: string): string {
  try {
    return new URL(url).pathname.match(/\/products\/([^/?#]+)/)?.[1] ?? '';
  } catch {
    return '';
  }
}

function hifigoLinks(row: Row): string[] {
  return [row.officialStoreUrl, ...row.buyLinks.split(';').map((item) => item.slice(item.indexOf('|') + 1).trim())].filter(isHifigoUrl);
}

/** Pairs products with database rows. Each product goes to the row with the longest matching model name. */
export function matchProducts(rows: Row[], products: ShopifyProduct[], allRows: Row[] = rows): Match[] {
  const byRow = new Map<number, Match[]>();

  for (const product of products) {
    const title = normalize(product.title);
    if (NOT_A_PLAYER.test(title) || NOT_A_PLAYER.test(normalize(product.product_type ?? ''))) continue;

    const candidates = rows.filter((row) => (hasPhrase(title, row.brand) || normalize(product.vendor ?? '') === normalize(row.brand)) && hasPhrase(title, row.model));
    if (!candidates.length) continue;
    const longest = Math.max(...candidates.map((row) => normalize(row.model).length));
    const best = candidates.filter((row) => normalize(row.model).length === longest);

    for (const row of best) {
      const suffix = wordAfter(title, row.model);
      const sameModel = allRows.filter((other) => normalize(other.brand) === normalize(row.brand) && normalize(other.model) === normalize(row.model));
      const notes: string[] = [];
      if (suffix && MODEL_SUFFIX.test(suffix)) notes.push(`title continues with "${suffix}", which may be a different model`);
      if (sameModel.length > 1 && !(row.variant && hasPhrase(title, row.variant))) notes.push('the database has more than one row for this model');
      const match: Match = { row, product, url: `${STORE}/products/${product.handle}`, confident: notes.length === 0, reason: notes.join('; ') };
      byRow.set(row.index, [...(byRow.get(row.index) ?? []), match]);
    }
  }

  return [...byRow.values()].flatMap((matches) => {
    if (matches.length === 1) return matches;
    // Several products fit one player (bundles, editions): list them all for a person to pick.
    return matches.map((match) => ({ ...match, confident: false, reason: [match.reason, `${matches.length} HiFiGo products match this player`].filter(Boolean).join('; ') }));
  });
}

/** Rows with no working HiFiGo link (none yet, or every one is gone), paired with the products that would fill them. */
export function newMatches(rows: Row[], products: ShopifyProduct[], gone: Set<string> = new Set()): Match[] {
  return matchProducts(rows.filter((row) => hifigoLinks(row).every((url) => gone.has(url))), products, rows);
}

/** The row's buy links without the given URLs. */
export function removeLinks(buyLinks: string, gone: Set<string>): string {
  const items = buyLinks.split(';').map((item) => item.trim()).filter(Boolean);
  const kept = items.filter((item) => !gone.has(item.slice(item.indexOf('|') + 1).trim()));
  return kept.length === items.length ? buyLinks : kept.join('; ');
}

/** The row's buy links with dead HiFiGo links removed and the new one added. */
export function replaceHifigoLink(buyLinks: string, url: string, gone: Set<string>): string {
  return appendLink(removeLinks(buyLinks, gone), LABEL, url);
}

async function getJson(url: string): Promise<{ status: number; body: unknown }> {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
  return { status: response.status, body: response.ok ? await response.json() : null };
}

async function fetchCatalog(): Promise<ShopifyProduct[]> {
  const products: ShopifyProduct[] = [];
  for (let page = 1; page <= 40; page += 1) {
    const { status, body } = await getJson(`${CATALOG}?limit=250&page=${page}`);
    if (status !== 200) throw new Error(`HiFiGo catalog returned HTTP ${status}`);
    const batch = (body as { products?: ShopifyProduct[] }).products ?? [];
    products.push(...batch);
    if (batch.length < 250) break;
  }
  return products;
}

async function checkLinks(rows: Row[], catalog: ShopifyProduct[]): Promise<LinkCheck[]> {
  const known = new Map(catalog.map((product) => [product.handle, product]));
  const checks: LinkCheck[] = [];
  for (const row of rows) {
    for (const url of hifigoLinks(row)) {
      const handle = handleOf(url);
      let product = known.get(handle);
      let state: LinkCheck['state'] = 'ok';
      if (!product) {
        try {
          const { status, body } = await getJson(`${STORE}/products/${handle}.js`);
          if (status === 404) state = 'missing';
          else if (status !== 200) state = 'error';
          else product = body as ShopifyProduct;
        } catch {
          state = 'error';
        }
      }
      if (product && !(product.variants ?? []).some((variant) => variant.available !== false)) state = 'sold-out';
      checks.push({ row, url, state });
    }
  }
  return checks;
}

const name = (row: Row) => [row.brand, row.model, row.variant].filter(Boolean).join(' ');

export function report(matches: Match[], checks: LinkCheck[], catalogSize: number, wrote: boolean): string {
  const confident = matches.filter((match) => match.confident);
  const review = matches.filter((match) => !match.confident);
  const problems = checks.filter((check) => check.state !== 'ok');
  const lines = [
    '# HiFiGo link report',
    '',
    `Read ${catalogSize} products from the HiFiGo catalog and checked ${checks.length} existing HiFiGo links.`,
    '',
    `## New or replacement links${wrote ? ' written to daps.csv' : ' ready to add'} (${confident.length})`,
    '',
    ...(confident.length ? confident.map((match) => `- ${name(match.row)}: [${match.product.title}](${match.url})${hifigoLinks(match.row).length ? ' (replaces a dead link)' : ''}`) : ['None.']),
    '',
    `## Possible matches to check by hand (${review.length})`,
    '',
    ...(review.length ? review.map((match) => `- ${name(match.row)}: [${match.product.title}](${match.url}) (${match.reason})`) : ['None.']),
    '',
    `## Existing links with problems (${problems.length})`,
    '',
    ...(problems.length
      ? problems.map((check) => `- ${name(check.row)}: ${check.url} is ${check.state === 'missing' ? 'gone (404)' : check.state === 'sold-out' ? 'sold out' : 'not reachable'}`)
      : ['None.']),
    '',
  ];
  if (!wrote && confident.length) lines.push('Run `npm run affiliates:hifigo -- --write` and then `npm run generate:data` to add the new links.', '');
  return lines.join('\n');
}

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const csvPath = resolve(root, 'src/data/daps.csv');
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const prune = args.includes('--prune');
  const catalogFile = args.includes('--catalog') ? args[args.indexOf('--catalog') + 1] : '';

  const csv = readFileSync(csvPath, 'utf8');
  const table = csvCells(csv);
  const column = (header: string) => table.headers.indexOf(header);
  const rows: Row[] = table.rows.map((cells, index) => ({
    index,
    brand: cells[column('Brand')]?.value ?? '',
    model: cells[column('Model')]?.value ?? '',
    variant: cells[column('Variant')]?.value ?? '',
    buyLinks: cells[column('buy_links')]?.value ?? '',
    officialStoreUrl: cells[column('official_store_url')]?.value ?? '',
  }));

  const catalog = catalogFile
    ? ((JSON.parse(readFileSync(catalogFile, 'utf8')) as { products: ShopifyProduct[] }).products)
    : await fetchCatalog();
  const checks = catalogFile ? [] : await checkLinks(rows, catalog);
  const gone = new Set(checks.filter((check) => check.state === 'missing').map((check) => check.url));
  const matches = newMatches(rows, catalog, gone);

  if (write || prune) {
    const replaced = new Map(write ? matches.filter((match) => match.confident).map((match) => [match.row.index, match.url]) : []);
    const edits = rows.flatMap((row) => {
      const url = replaced.get(row.index);
      const value = url ? replaceHifigoLink(row.buyLinks, url, gone) : prune ? removeLinks(row.buyLinks, gone) : row.buyLinks;
      return value === row.buyLinks ? [] : [{ row: row.index, column: column('buy_links'), value }];
    });
    writeFileSync(csvPath, editCsvCells(csv, table, edits));
  }

  const text = report(matches, checks, catalog.length, write);
  mkdirSync(resolve(root, 'tmp'), { recursive: true });
  writeFileSync(resolve(root, 'tmp/hifigo-links-report.md'), text);
  writeFileSync(resolve(root, 'tmp/hifigo-links-result.json'), JSON.stringify({
    added: write ? matches.filter((match) => match.confident).length : 0,
    confident: matches.filter((match) => match.confident).length,
    review: matches.filter((match) => !match.confident).length,
    problems: checks.filter((check) => check.state !== 'ok').length,
  }, null, 2));
  console.log(text);

  const findings = matches.length + checks.filter((check) => check.state !== 'ok').length;
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `has_findings=${findings > 0}\n`, { flag: 'a' });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
