import { computed, ref, watch } from 'vue';
import type { MixedSpecValue } from '@app/types/dap';
import { getRates, isUsable, priceText, type RateTable } from './currency';
import { load, save } from './storage';

/* The chosen currency and the rates behind it, shared by every price on the page. */
const stored = load<unknown>('rates', null);
const table = ref<RateTable | null>(isUsable(stored, Date.now()) ? stored : null);
export const rateTable = computed(() => table.value);
export const loadingRates = ref(false);

const savedCode = load<unknown>('currency', 'USD');
export const currency = ref(typeof savedCode === 'string' && /^[A-Z]{3}$/.test(savedCode) ? savedCode : 'USD');

/** The rate in use. Null means prices are in US dollars, by choice or because no rate is available. */
export const activeRate = computed(() => (currency.value === 'USD' ? null : table.value?.rates[currency.value] ?? null));
export const shownCurrency = computed(() => activeRate.value?.code ?? 'USD');

/** Nothing is requested while prices are in US dollars and the selector is closed. */
export async function loadRates() {
  if (loadingRates.value) return;
  loadingRates.value = true;
  try {
    table.value = await getRates({ stored: table.value ?? load<unknown>('rates', null), now: Date.now(), fetcher: (url, options) => fetch(url, options), save: (value) => save('rates', value) });
  } finally {
    loadingRates.value = false;
  }
}
export const price = (msrp: MixedSpecValue) => priceText(msrp, activeRate.value);

export function startCurrency() {
  watch(currency, (code) => save('currency', code));
  const refresh = () => { if (currency.value !== 'USD') loadRates(); };
  window.addEventListener('online', refresh);
  refresh();
}
