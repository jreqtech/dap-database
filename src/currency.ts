import type { MixedSpecValue } from '@app/types/dap';
import { numberFromMixed } from '@app/utils/filters';
import { formatCompactPrice } from '@app/utils/formatters';

/**
 * Converted prices are for display only. Records, filters and sorting always use the recorded USD price.
 *
 * Rates come from Frankfurter (https://frankfurter.dev): daily reference rates from central banks, with no key.
 * Its rate list also holds crypto and metals, so the currency list is needed to tell them apart.
 */
const RATES_URL = 'https://api.frankfurter.dev/v2/rates?base=USD';
const CURRENCIES_URL = 'https://api.frankfurter.dev/v2/currencies';
const HOUR = 3_600_000;
const FRESH_FOR = 12 * HOUR; // The provider publishes daily.
const USABLE_FOR = 7 * 24 * HOUR; // Without a new answer, older rates than this are dropped and prices return to USD.
const TIMEOUT = 8000;

export interface Rate { code: string; name: string; rate: number; date: string }
export interface RateTable { fetchedAt: number; rates: Record<string, Rate> }

export const COMMON = ['USD', 'PHP', 'EUR', 'GBP', 'JPY', 'CNY', 'KRW', 'SGD', 'MYR', 'AUD', 'CAD', 'INR'];

const isRate = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
const isDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export function parseRates(rates: unknown, currencies: unknown, now: number): RateTable {
  if (!Array.isArray(rates) || !Array.isArray(currencies)) throw new Error('Unexpected answer from the exchange-rate provider');
  const names = new Map<string, string>(currencies
    .filter((item) => item?.type === 'currency' && /^[A-Z]{3}$/.test(item.iso_code))
    .map((item) => [item.iso_code, String(item.name || item.iso_code)]));
  const table: RateTable = { fetchedAt: now, rates: {} };
  for (const row of rates) {
    if (row?.base !== 'USD' || !names.has(row.quote) || !isRate(row.rate) || !isDate(row.date)) continue;
    table.rates[row.quote] = { code: row.quote, name: names.get(row.quote)!, rate: row.rate, date: row.date };
  }
  if (Object.keys(table.rates).every((code) => code === 'USD')) throw new Error('No usable exchange rates');
  return table;
}

/** Checks what came out of browser storage: its shape, and that it is recent enough to show. */
export function isUsable(value: unknown, now: number): value is RateTable {
  const table = value as RateTable | null;
  if (!table || typeof table.fetchedAt !== 'number' || !table.rates || typeof table.rates !== 'object') return false;
  const age = now - table.fetchedAt;
  const list = Object.entries(table.rates);
  return age > -HOUR && age < USABLE_FOR && list.length > 0
    && list.every(([code, item]) => item?.code === code && typeof item.name === 'string' && isRate(item.rate) && isDate(item.date));
}

type Fetcher = (url: string, options: { signal: AbortSignal }) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
/** Cached rates when they are fresh, new ones when not. Null means there is nothing safe to show. */
export async function getRates({ stored, now, fetcher, save }: { stored: unknown; now: number; fetcher: Fetcher; save: (table: RateTable) => void }): Promise<RateTable | null> {
  const cached = isUsable(stored, now) ? stored : null;
  if (cached && now - cached.fetchedAt < FRESH_FOR) return cached;
  const get = async (url: string) => {
    const answer = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!answer.ok) throw new Error('The exchange-rate provider returned an error');
    return answer.json();
  };
  try {
    const [rates, currencies] = await Promise.all([get(RATES_URL), get(CURRENCIES_URL)]);
    const table = parseRates(rates, currencies, now);
    save(table);
    return table;
  } catch {
    return cached; // Offline, blocked or damaged: the panel says so and offers another try.
  }
}

/* Display. The site is in English, so numbers follow en-US like the recorded prices do. */
const symbol = (code: string, currencyDisplay: 'symbol' | 'narrowSymbol') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: code, currencyDisplay }).formatToParts(0).find((part) => part.type === 'currency')!.value;
/** Short symbols such as "$" and "kr" belong to several currencies. Those keep the longer form, like "CA$" or "SEK". */
const SHARED = new Set(['$', '£', '¥', '₩', 'kr', 'Rs', 'K', 'L', 'P', 'T', 'Br', 'F', 'C$', '⃀']);
const displays = new Map<string, 'symbol' | 'narrowSymbol'>();
function displayOf(code: string) {
  if (!displays.has(code)) displays.set(code, SHARED.has(symbol(code, 'narrowSymbol')) ? 'symbol' : 'narrowSymbol');
  return displays.get(code)!;
}
export const symbolOf = (code: string) => symbol(code, displayOf(code));

const formats = new Map<string, Intl.NumberFormat>();
export function formatMoney(amount: number, code: string): string {
  // From 100 up, cents would claim more precision than an estimate has.
  const whole = Math.abs(amount) >= 100;
  const key = `${code}${whole}`;
  if (!formats.has(key)) formats.set(key, new Intl.NumberFormat('en-US', { style: 'currency', currency: code, currencyDisplay: displayOf(code), ...(whole ? { maximumFractionDigits: 0 } : {}) }));
  return formats.get(key)!.format(amount);
}

/** One unit of USD, with enough digits to check a conversion by hand. */
export const formatRate = (rate: Rate) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: rate.code, currencyDisplay: displayOf(rate.code), maximumSignificantDigits: 5 }).format(rate.rate);

export interface PriceText { text: string; approximate: boolean; usd: string }
export function priceText(msrp: MixedSpecValue, rate: Rate | null | undefined): PriceText {
  const usd = formatCompactPrice(msrp);
  const amount = numberFromMixed(msrp);
  if (!rate || rate.code === 'USD' || amount === null) return { text: usd, approximate: false, usd };
  return { text: formatMoney(amount * rate.rate, rate.code), approximate: true, usd };
}

export const rateDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

/* The selector */
export function sortCurrencies(table: RateTable): { common: Rate[]; others: Rate[] } {
  const common = COMMON.map((code) => table.rates[code]).filter(Boolean);
  const others = Object.values(table.rates).filter((item) => !COMMON.includes(item.code)).sort((a, b) => a.name.localeCompare(b.name));
  return { common, others };
}
const flat = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
export function searchCurrencies(table: RateTable, query: string): Rate[] {
  const term = flat(query);
  const { common, others } = sortCurrencies(table);
  const rank = (item: Rate) => {
    const code = flat(item.code);
    const name = flat(item.name);
    if (code === term || flat(symbolOf(item.code)) === term) return 0;
    if (code.startsWith(term)) return 1;
    if (name.split(/\s+/).some((word) => word.startsWith(term))) return 2;
    return name.includes(term) ? 3 : 99;
  };
  return [...common, ...others].map((item) => ({ item, rank: rank(item) })).filter((entry) => entry.rank < 99).sort((a, b) => a.rank - b.rank).map((entry) => entry.item);
}
