import { computed, ref, watch } from 'vue';
import rawDaps from '@app/data/daps.json';
import type { Dap, DapFilters, SortKey } from '@app/types/dap';
import { filterDaps, numberFromMixed, sortDaps, uniqueSorted } from '@app/utils/filters';
import { verificationGroup } from '@app/utils/dapDisplay';
import { dapSlug } from '@app/utils/slugs';
import { isAppAddress, parseRoute, routePath, type Route } from './routes';
import { sizeOf } from './scale';
import { load, save } from './storage';

export const homeUrl = import.meta.env.BASE_URL;
export const daps = rawDaps as unknown as Dap[];
export const dapById = new Map(daps.map((dap) => [dap.id, dap]));
export const dapBySlug = new Map(daps.map((dap) => [dapSlug(dap), dap]));
const sizes = new Map(daps.map((dap) => [dap.id, sizeOf(dap)]));

/* Filters. The app's own filterDaps does the matching; height is added on top. */
export type Filters = DapFilters & { sizeMin: string; sizeMax: string };
export const emptyFilters = (): Filters => ({
  search: '', brand: [], status: [], verificationStatus: [],
  priceMin: '', priceMax: '', yearMin: '', yearMax: '', ramMin: '', ramMax: '', storageMin: '', storageMax: '',
  storageExpansion: [], outputPorts: [], platform: [], connectivity: [], has44mmOnly: false, androidOnly: false,
  sizeMin: '', sizeMax: '',
});
export const filters = ref<Filters>(emptyFilters());

export function applyFilters(state: Filters): Dap[] {
  const matches = filterDaps(daps, state);
  if (!state.sizeMin && !state.sizeMax) return matches;
  const min = state.sizeMin ? Number(state.sizeMin) : -Infinity;
  const max = state.sizeMax ? Number(state.sizeMax) : Infinity;
  return matches.filter((dap) => {
    const height = sizes.get(dap.id)?.height;
    return height !== undefined && height >= min && height <= max;
  });
}

export type ListKey = 'brand' | 'outputPorts' | 'platform' | 'connectivity' | 'storageExpansion' | 'status' | 'verificationStatus';
export interface FilterGroup {
  key: ListKey;
  label: string;
  hint?: string;
  mode: 'any' | 'all' | 'one';
  options: Array<{ value: string; label: string }>;
}
const same = (values: string[]) => values.map((value) => ({ value, label: value }));
export const filterGroups: FilterGroup[] = [
  { key: 'brand', label: 'Brand', mode: 'any', options: same(uniqueSorted(daps.map((dap) => dap.brand))) },
  { key: 'outputPorts', label: 'Outputs', hint: 'Players must have every output you pick.', mode: 'all', options: ['2.5mm', '3.5mm', '4.4mm', '6.35mm'].map((value) => ({ value, label: value.replace('mm', ' mm') })) },
  { key: 'platform', label: 'System', mode: 'one', options: [{ value: 'Android', label: 'Android' }, { value: 'Non-Android', label: 'Other or not listed' }] },
  { key: 'connectivity', label: 'Wireless', hint: 'Players must have everything you pick.', mode: 'all', options: same(['Bluetooth', 'Wi-Fi', 'Cellular', '4G', '5G']) },
  { key: 'storageExpansion', label: 'Memory card', mode: 'any', options: [{ value: 'expandable', label: 'Has a card slot' }, { value: 'none', label: 'No card slot' }, { value: 'unknown', label: 'Unknown' }] },
  { key: 'status', label: 'Availability', mode: 'any', options: same(uniqueSorted(daps.map((dap) => dap.status))) },
  { key: 'verificationStatus', label: 'Source quality', mode: 'any', options: same(uniqueSorted(daps.map((dap) => dap.verificationStatus))) },
];

export function toggleOption(group: FilterGroup, value: string) {
  const current = filters.value[group.key];
  const next = current.includes(value)
    ? current.filter((item) => item !== value)
    : group.mode === 'one' ? [value] : [...current, value];
  filters.value = { ...filters.value, [group.key]: next };
}

/** How many players each option gives, with every other filter still applied. */
export const optionCounts = computed(() => {
  const counts: Record<string, number> = {};
  for (const group of filterGroups) {
    for (const { value } of group.options) {
      const picked = filters.value[group.key];
      const list = group.mode === 'all' ? [...new Set([...picked, value])] : [value];
      counts[`${group.key}:${value}`] = applyFilters({ ...filters.value, [group.key]: list }).length;
    }
  }
  return counts;
});

/* Range filters: one scale each, split into bins for the small chart. */
export interface Bin { lo: number; hi: number; label: string; tick: string }
export interface Scale {
  key: 'price' | 'year' | 'storage' | 'ram' | 'size';
  label: string;
  minKey: 'priceMin' | 'yearMin' | 'storageMin' | 'ramMin' | 'sizeMin';
  maxKey: 'priceMax' | 'yearMax' | 'storageMax' | 'ramMax' | 'sizeMax';
  unit: string;
  missing: string;
  value: (dap: Dap) => number | null;
  format: (value: number) => string;
  bins: Bin[];
}
const money = (value: number) => `$${Math.floor(value).toLocaleString('en-US')}`;
const memory = (value: number) => (value === 0 ? 'None' : value < 1 ? `${Math.round(value * 1000)} MB` : `${value} GB`);
const present = (read: (dap: Dap) => number | null) =>
  [...new Set(daps.map(read).filter((value): value is number => value !== null))].sort((a, b) => a - b);
function steps(starts: number[], end: number, gap: number, text: (value: number) => string, every: number): Bin[] {
  return starts.map((lo, index) => {
    const hi = Number(((starts[index + 1] ?? end) - gap).toFixed(2));
    return { lo, hi, label: `${text(lo)} to ${text(hi)}`, tick: index % every === 0 ? text(lo) : '' };
  });
}
const exact = (values: number[], text: (value: number) => string): Bin[] =>
  values.map((value) => ({ lo: value, hi: value, label: text(value), tick: text(value) }));

const priceOf = (dap: Dap) => numberFromMixed(dap.msrpUsd);
const yearOf = (dap: Dap) => numberFromMixed(dap.releaseYear);
const storageOf = (dap: Dap) => numberFromMixed(dap.storageGb);
const ramOf = (dap: Dap) => numberFromMixed(dap.ramGb);
const heightOf = (dap: Dap) => sizes.get(dap.id)?.height ?? null;
const years = present(yearOf);

export const scales: Scale[] = [
  { key: 'price', label: 'Price', minKey: 'priceMin', maxKey: 'priceMax', unit: 'US dollars', missing: 'no listed price', value: priceOf, format: money,
    bins: steps([0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1000, 1200, 1400, 1700, 2000, 2500, 3000, 3500, 4000, 5000], 6000, 0.01, money, 2) },
  { key: 'year', label: 'Year', minKey: 'yearMin', maxKey: 'yearMax', unit: 'release year', missing: 'no listed year', value: yearOf, format: String,
    bins: exact(Array.from({ length: years[years.length - 1] - years[0] + 1 }, (_, index) => years[0] + index), String) },
  { key: 'size', label: 'Height', minKey: 'sizeMin', maxKey: 'sizeMax', unit: 'millimetres, longest side', missing: 'no listed dimensions', value: heightOf, format: (value) => `${Math.round(value)} mm`,
    bins: [
      ...steps(Array.from({ length: 13 }, (_, index) => 40 + index * 10), 170, 0.1, (value) => `${Math.floor(value)} mm`, 2),
      { lo: 170, hi: 260, label: '170 mm and up', tick: '170 mm +' },
    ] },
  { key: 'storage', label: 'Storage', minKey: 'storageMin', maxKey: 'storageMax', unit: 'gigabytes built in', missing: 'no listed storage', value: storageOf, format: memory, bins: exact(present(storageOf), memory) },
  { key: 'ram', label: 'RAM', minKey: 'ramMin', maxKey: 'ramMax', unit: 'gigabytes', missing: 'no listed RAM', value: ramOf, format: memory, bins: exact(present(ramOf), memory) },
];

export function setRange(scale: Scale, min: string, max: string) {
  filters.value = { ...filters.value, [scale.minKey]: min, [scale.maxKey]: max };
}
export function rangeLabel(scale: Scale): string {
  const min = filters.value[scale.minKey];
  const max = filters.value[scale.maxKey];
  if (!min && !max) return '';
  if (!max) return `${scale.format(Number(min))} and up`;
  if (!min) return `up to ${scale.format(Number(max))}`;
  const low = scale.format(Number(min));
  const high = scale.format(Number(max));
  return low === high ? low : `${low} to ${high}`;
}

export interface Chip { id: string; label: string; remove: () => void }
export const chips = computed<Chip[]>(() => {
  const list: Chip[] = [];
  if (filters.value.search.trim()) {
    list.push({ id: 'search', label: `“${filters.value.search.trim()}”`, remove: () => { filters.value = { ...filters.value, search: '' }; } });
  }
  for (const scale of scales) {
    const label = rangeLabel(scale);
    if (label) list.push({ id: scale.key, label: `${scale.label}: ${label}`, remove: () => setRange(scale, '', '') });
  }
  for (const group of filterGroups) {
    for (const value of filters.value[group.key]) {
      const option = group.options.find((item) => item.value === value);
      list.push({ id: `${group.key}:${value}`, label: `${group.label}: ${option?.label ?? value}`, remove: () => toggleOption(group, value) });
    }
  }
  return list;
});
export function clearFilters() {
  filters.value = emptyFilters();
}

/* Sorting */
export type Sort = { key: SortKey | 'size'; direction: 'asc' | 'desc' };
export const defaultSort: Sort = { key: 'releaseYear', direction: 'desc' };
export const sort = ref<Sort>({ ...defaultSort });
export const sortOptions: Array<{ id: string; label: string }> = [
  { id: 'releaseYear:desc', label: 'Newest' },
  { id: 'releaseYear:asc', label: 'Oldest' },
  { id: 'msrpUsd:asc', label: 'Price, low to high' },
  { id: 'msrpUsd:desc', label: 'Price, high to low' },
  { id: 'size:asc', label: 'Smallest' },
  { id: 'size:desc', label: 'Largest' },
  { id: 'batteryMah:desc', label: 'Biggest battery' },
  { id: 'brand:asc', label: 'Brand, A to Z' },
  { id: 'brand:desc', label: 'Brand, Z to A' },
  { id: 'model:asc', label: 'Model, A to Z' },
  { id: 'officialFirst:asc', label: 'Official sources first' },
];
export function sortById(id: string) {
  const [key, direction] = id.split(':');
  sort.value = { key: key as Sort['key'], direction: direction as Sort['direction'] };
}
export function cycleSort(key: SortKey) {
  if (sort.value.key !== key) sort.value = { key, direction: 'asc' };
  else if (sort.value.direction === 'asc') sort.value = { key, direction: 'desc' };
  else sort.value = { ...defaultSort };
}

export const matches = computed(() => applyFilters(filters.value));
export const matchIds = computed(() => new Set(matches.value.map((dap) => dap.id)));
export const visible = computed<Dap[]>(() => {
  const { key, direction } = sort.value;
  if (key !== 'size') return sortDaps(matches.value, { key, direction });
  const sign = direction === 'asc' ? 1 : -1;
  return [...matches.value].sort((a, b) => {
    const left = heightOf(a);
    const right = heightOf(b);
    if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
    return sign * (left - right) || a.model.localeCompare(b.model);
  });
});

/* Grouping is optional. Groups follow the sort, so each heading says something true about its players. */
const groupNames: Partial<Record<Sort['key'], string>> = { releaseYear: 'year', brand: 'brand', msrpUsd: 'price', officialFirst: 'source', size: 'height' };
export const groupBy = computed(() => groupNames[sort.value.key] ?? '');
const priceBands: Array<[number, string]> = [[100, 'Under $100'], [250, '$100 to $249'], [500, '$250 to $499'], [1000, '$500 to $999'], [2000, '$1,000 to $1,999'], [Infinity, '$2,000 and up']];
const sourceNames = { official: 'Official source', community: 'Review or web source', unverified: 'Needs a source' };
function shelfName(dap: Dap): string {
  switch (sort.value.key) {
    case 'releaseYear': return dap.releaseYear === null ? 'No year' : String(dap.releaseYear);
    case 'brand': return dap.brand;
    case 'msrpUsd': {
      const price = priceOf(dap);
      return price === null ? 'No listed price' : priceBands.find(([limit]) => price < limit)![1];
    }
    case 'officialFirst': return sourceNames[verificationGroup(dap.verificationStatus)];
    case 'size': {
      const height = heightOf(dap);
      return height === null ? 'No listed size' : height < 85.6 ? 'Shorter than a bank card' : height < 120 ? 'Up to 119 mm' : height < 140 ? '120 to 139 mm' : '140 mm and up';
    }
    default: return '';
  }
}
export const shelves = computed(() => {
  if (!grouped.value || !groupBy.value) return [{ name: '', daps: visible.value }];
  const list: Array<{ name: string; daps: Dap[] }> = [];
  for (const dap of visible.value) {
    const name = shelfName(dap);
    const last = list[list.length - 1];
    if (last?.name === name) last.daps.push(dap);
    else list.push({ name, daps: [dap] });
  }
  return list;
});

export const view = ref<'grid' | 'table'>(load<string>('view', 'grid') === 'table' ? 'table' : 'grid');
export const grouped = ref<boolean>(load('grouped', false));
watch(view, (value) => save('view', value));
watch(grouped, (value) => save('grouped', value));

/* Compare picks */
export const MAX_COMPARE = 3;
export const compareIds = ref<string[]>([]);
export const compareNotice = ref('');
export function toggleCompare(id: string) {
  compareNotice.value = '';
  if (compareIds.value.includes(id)) compareIds.value = compareIds.value.filter((item) => item !== id);
  else if (compareIds.value.length < MAX_COMPARE) compareIds.value = [...compareIds.value, id];
  else compareNotice.value = 'Compare holds three players. Remove one to add another.';
}
export const compareHash = computed(() => {
  const slugs = compareIds.value.map((id) => dapSlug(dapById.get(id)!));
  return `${homeUrl}${slugs.length ? `#/compare?daps=${slugs.map(encodeURIComponent).join(',')}` : '#/compare'}`;
});

/* Routes. The build renders pages without a browser, and sets the route itself. */
export const route = ref<Route>({ name: 'players' });
/** False until the first move inside the app. The page a visitor lands on keeps its own scroll and focus. */
export let hasNavigated = false;

function readCompare() {
  const { hash } = window.location;
  if (!hash.startsWith('#/compare?')) return;
  const slugs = (new URLSearchParams(hash.slice(hash.indexOf('?') + 1)).get('daps') ?? '').split(',');
  const ids = slugs.map((slug) => dapBySlug.get(slug.trim())?.id).filter((id): id is string => Boolean(id));
  compareIds.value = [...new Set(ids)].slice(0, MAX_COMPARE);
}
function readAddress() {
  readCompare();
  const next = parseRoute(window.location, homeUrl);
  const { pathname, search, hash } = window.location;
  const path = routePath(next, window.location, homeUrl);
  // Old "#/dap/..." links end up on the player's own address.
  if (path !== `${pathname}${hash}`) {
    const [page, anchor] = path.split('#');
    window.history.replaceState(null, '', `${page}${search}${anchor === undefined ? '' : `#${anchor}`}`);
  }
  route.value = next;
}
export function navigate(url: string) {
  const target = new URL(url, window.location.href);
  if (target.href === window.location.href) return;
  hasNavigated = true;
  window.history.pushState(null, '', target);
  readAddress();
}
function followLink(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = (event.target as Element).closest?.('a');
  if (!link?.href || link.target || link.hasAttribute('download')) return;
  if (link.origin !== window.location.origin || !isAppAddress(link, homeUrl)) return;
  event.preventDefault();
  navigate(link.href);
}
export function startRouter() {
  readAddress();
  document.addEventListener('click', followLink);
  // Back, forward, and a hand-edited "#" part.
  window.addEventListener('popstate', () => {
    hasNavigated = true;
    readAddress();
  });
}
watch(compareIds, () => {
  if (compareIds.value.length < MAX_COMPARE) compareNotice.value = '';
  if (route.value.name === 'compare' && `${window.location.pathname}${window.location.hash}` !== compareHash.value) {
    window.history.replaceState(null, '', compareHash.value);
  }
});
