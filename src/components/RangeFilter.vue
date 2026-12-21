<script setup lang="ts">
import { computed, ref } from 'vue';
import { price, shownCurrency } from '../money';
import { daps, filters, matchIds, rangeLabel, scales, setRange, type Scale } from '../store';

const props = defineProps<{ scaleKey: Scale['key'] }>();
const scale = computed(() => scales.find((item) => item.key === props.scaleKey)!);
const bins = computed(() => scale.value.bins);
const last = computed(() => bins.value.length - 1);

/* Grey is every player in the bin. Blue is how many of them pass the current filters. */
const columns = computed(() => bins.value.map((bin) => {
  const members = daps.filter((dap) => {
    const value = scale.value.value(dap);
    return value !== null && value >= bin.lo && value <= bin.hi;
  });
  return { total: members.length, lit: members.filter((dap) => matchIds.value.has(dap.id)).length };
}));
const tallest = computed(() => Math.max(...columns.value.map((column) => column.total), 1));
const unlisted = computed(() => daps.filter((dap) => scale.value.value(dap) === null).length);

const min = computed(() => filters.value[scale.value.minKey]);
const max = computed(() => filters.value[scale.value.maxKey]);
const isRanged = computed(() => Boolean(min.value || max.value));
const from = computed(() => {
  if (!min.value) return 0;
  const index = bins.value.findIndex((bin) => bin.hi >= Number(min.value));
  return index < 0 ? last.value : index;
});
const to = computed(() => {
  if (!max.value) return last.value;
  let index = last.value;
  while (index > 0 && bins.value[index].lo > Number(max.value)) index -= 1;
  return Math.max(index, from.value);
});

function selectBins(a: number, b: number) {
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  // An end of the scale means "no limit" on that side. With no limits at all, players without a listed value stay in.
  setRange(scale.value, start === 0 ? '' : String(bins.value[start].lo), end === last.value ? '' : String(bins.value[end].hi));
}
function moveFrom(event: Event) {
  const input = event.target as HTMLInputElement;
  selectBins(Math.min(Number(input.value), to.value), to.value);
  input.value = String(from.value);
}
function moveTo(event: Event) {
  const input = event.target as HTMLInputElement;
  selectBins(from.value, Math.max(Number(input.value), from.value));
  input.value = String(to.value);
}
function typeLimit(which: 'min' | 'max', event: Event) {
  const input = event.target as HTMLInputElement;
  const low = bins.value[0].lo;
  const high = bins.value[last.value].hi;
  const clean = (text: string) => (text.trim() && Number.isFinite(Number(text)) ? String(Math.min(high, Math.max(low, Number(text)))) : '');
  let nextMin = which === 'min' ? clean(input.value) : min.value;
  let nextMax = which === 'max' ? clean(input.value) : max.value;
  if (nextMin && nextMax && Number(nextMin) > Number(nextMax)) [nextMin, nextMax] = [nextMax, nextMin];
  setRange(scale.value, nextMin, nextMax);
  input.value = which === 'min' ? nextMin : nextMax;
}
/* Drag across the chart to select a range. Click one column to select it, and again to clear. */
const chart = ref<HTMLElement | null>(null);
const hover = ref<number | null>(null);
const dragStart = ref<number | null>(null);
function indexAt(event: PointerEvent) {
  const rect = chart.value!.getBoundingClientRect();
  const index = Math.floor(((event.clientX - rect.left) / rect.width) * bins.value.length);
  return Math.min(last.value, Math.max(0, index));
}
function down(event: PointerEvent) {
  if (event.button !== 0) return;
  dragStart.value = indexAt(event);
  chart.value!.setPointerCapture(event.pointerId);
}
function move(event: PointerEvent) {
  hover.value = indexAt(event);
  if (dragStart.value !== null && hover.value !== dragStart.value) selectBins(dragStart.value, hover.value);
}
function up(event: PointerEvent) {
  if (dragStart.value === null) return;
  const index = indexAt(event);
  if (index === dragStart.value) {
    if (isRanged.value && from.value === index && to.value === index) setRange(scale.value, '', '');
    else selectBins(index, index);
  }
  dragStart.value = null;
}
function cancel() {
  dragStart.value = null;
  hover.value = null;
}

/* Limits are always in US dollars. With another currency chosen, the readout says so and adds the estimate. */
const isConverted = computed(() => props.scaleKey === 'price' && shownCurrency.value !== 'USD');
const estimate = computed(() => {
  const low = min.value && price(Number(min.value)).text;
  const high = max.value && price(Number(max.value)).text;
  return low && high ? `${low} to ${high}` : low ? `${low} and up` : `up to ${high}`;
});

const readout = computed(() => {
  if (hover.value !== null && hover.value <= last.value) {
    const column = columns.value[hover.value];
    const count = column.lit === column.total ? `${column.total}` : `${column.lit} of ${column.total}`;
    return `${bins.value[hover.value].label}: ${count} ${column.total === 1 ? 'player' : 'players'}`;
  }
  if (isConverted.value && !isRanged.value) return 'Any price. Limits are in US dollars.';
  if (isConverted.value) return `${rangeLabel(scale.value)} (≈ ${estimate.value}). Leaves out ${unlisted.value} with ${scale.value.missing}.`;
  if (isRanged.value && unlisted.value) return `Leaves out ${unlisted.value} with ${scale.value.missing}.`;
  return rangeLabel(scale.value) || `Any ${scale.value.label === 'RAM' ? 'RAM' : scale.value.label.toLowerCase()}`;
});
</script>

<template>
  <fieldset class="range">
    <legend class="sr-only">{{ scale.label }}</legend>
    <div class="range__display" :style="{ '--bins': bins.length }">
      <div ref="chart" class="range__chart" aria-hidden="true" @pointerdown="down" @pointermove="move" @pointerup="up" @pointerleave="hover = null" @pointercancel="cancel">
        <span v-for="(column, index) in columns" :key="index" class="range__bar" :class="{ 'is-hover': hover === index }">
          <i :style="{ height: `${(column.total / tallest) * 100}%` }"><b :style="{ height: `${column.total ? (column.lit / column.total) * 100 : 0}%` }" /></i>
        </span>
      </div>
      <div class="range__rail">
        <span :style="{ left: `${(from / bins.length) * 100}%`, right: `${((last - to) / bins.length) * 100}%` }" />
        <input type="range" min="0" :max="last" step="1" :value="from" :style="{ zIndex: from > last / 2 ? 3 : 1 }" :aria-label="`Lowest ${scale.label}`" :aria-valuetext="bins[from].label" @input="moveFrom" />
        <input type="range" min="0" :max="last" step="1" :value="to" style="z-index: 2" :aria-label="`Highest ${scale.label}`" :aria-valuetext="bins[to].label" @input="moveTo" />
      </div>
    </div>
    <p class="range__readout">{{ readout }}</p>
    <div class="range__exact">
      <label>From <input type="number" :value="min" :placeholder="String(bins[0].lo)" inputmode="decimal" step="any" :aria-label="`Lowest ${scale.label}, ${scale.unit}`" @change="typeLimit('min', $event)" /></label>
      <label>to <input type="number" :value="max" :placeholder="String(Math.ceil(bins[last].hi))" inputmode="decimal" step="any" :aria-label="`Highest ${scale.label}, ${scale.unit}`" @change="typeLimit('max', $event)" /></label>
      <button type="button" class="text-button" :disabled="!isRanged" @click="setRange(scale, '', '')">Clear</button>
    </div>
  </fieldset>
</template>
