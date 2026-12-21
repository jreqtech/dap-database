<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, watch } from 'vue';
import { formatRate, rateDate, searchCurrencies, sortCurrencies, symbolOf, type Rate } from '../currency';
import { activeRate, currency, loadingRates, loadRates, rateTable } from '../money';

const emit = defineEmits<{ done: [] }>();
const id = useId();
const query = ref('');
const active = ref(0);
const list = ref<HTMLElement | null>(null);

const groups = computed<Array<{ label: string; items: Rate[] }>>(() => {
  if (!rateTable.value) return [];
  if (query.value.trim()) return [{ label: '', items: searchCurrencies(rateTable.value, query.value) }];
  const { common, others } = sortCurrencies(rateTable.value);
  return [{ label: 'Common', items: common }, { label: 'All others', items: others }];
});
const items = computed(() => groups.value.flatMap((group) => group.items));
const indexOf = (item: Rate) => items.value.indexOf(item);

async function reveal() {
  await nextTick();
  list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}
function startAtCurrent() {
  active.value = Math.max(0, items.value.findIndex((item) => item.code === currency.value));
  reveal();
}
watch(query, () => { if (query.value.trim()) active.value = 0; else startAtCurrent(); });
watch(rateTable, startAtCurrent);
onMounted(() => {
  startAtCurrent();
  loadRates();
});

function pick(item: Rate) {
  currency.value = item.code;
  emit('done');
}
function keys(event: KeyboardEvent) {
  const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
  if (step) {
    event.preventDefault();
    active.value = Math.max(0, Math.min(items.value.length - 1, active.value + step));
    reveal();
  } else if (event.key === 'Enter' && items.value[active.value]) {
    event.preventDefault();
    pick(items.value[active.value]);
  }
}
</script>

<template>
  <div class="currency">
    <input
      v-model="query"
      type="search"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      aria-label="Search currencies"
      placeholder="Search currencies"
      aria-expanded="true"
      :aria-controls="`${id}-list`"
      :aria-activedescendant="items.length ? `${id}-${active}` : undefined"
      :aria-describedby="`${id}-note`"
      data-autofocus
      @keydown="keys"
    />
    <div v-if="items.length" :id="`${id}-list`" ref="list" class="currency__list" role="listbox" aria-label="Currencies">
      <div v-for="(group, number) in groups" :key="group.label" role="group" :aria-labelledby="group.label ? `${id}-group-${number}` : undefined">
        <p v-if="group.label" :id="`${id}-group-${number}`" role="presentation">{{ group.label }}</p>
        <div v-for="item in group.items" :id="`${id}-${indexOf(item)}`" :key="item.code" role="option" class="currency__item" :class="{ 'is-chosen': item.code === currency }" :aria-selected="indexOf(item) === active" @pointerdown.prevent @mousedown.prevent @mousemove="active = indexOf(item)" @click="pick(item)">
          <b>{{ item.code }}</b><span>{{ item.name }}<span v-if="item.code === currency" class="sr-only">, in use</span></span><small v-if="symbolOf(item.code) !== item.code">{{ symbolOf(item.code) }}</small>
        </div>
      </div>
    </div>
    <p v-else class="currency__empty" role="status">
      <template v-if="loadingRates">Loading exchange rates…</template>
      <template v-else-if="rateTable">No matching currencies</template>
      <template v-else>Exchange rates are unavailable, so prices are in US dollars. <button type="button" class="text-button" @click="loadRates">Try again</button></template>
    </p>
    <div :id="`${id}-note`" class="currency__note">
      <p v-if="activeRate"><b>1 USD ≈ {{ formatRate(activeRate) }}</b>, rate from {{ rateDate(activeRate.date) }}</p>
      <p v-else-if="rateTable && currency !== 'USD'">There is no current rate for {{ currency }}, so prices are in US dollars.</p>
      <p v-else-if="rateTable?.rates.USD">Latest rates: {{ rateDate(rateTable.rates.USD.date) }}</p>
      <p>Converted prices are estimates from the US list price, not local retail prices. Rates: <a href="https://frankfurter.dev" target="_blank" rel="noopener noreferrer">Frankfurter</a></p>
    </div>
  </div>
</template>
