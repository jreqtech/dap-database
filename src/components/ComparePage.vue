<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ChevronDown, ExternalLink } from 'lucide-vue-next';
import type { Dap } from '@app/types/dap';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { dapDetailHash } from '@app/utils/slugs';
import { compareGroups, compareValues } from '../specs';
import { load, save } from '../storage';
import { compareIds, dapById, MAX_COMPARE } from '../store';
import PriceText from './PriceText.vue';
import PlayerPicker from './PlayerPicker.vue';
import ProductPhoto from './ProductPhoto.vue';
import ScaleDrawing from './ScaleDrawing.vue';
import SourceNote from './SourceNote.vue';
import SpecText from './SpecText.vue';

const rel = 'noopener noreferrer nofollow';
const picks = computed(() => compareIds.value.map((id) => dapById.get(id)!));
const modes = [
  { id: 'all', label: 'All specs' },
  { id: 'mark', label: 'Mark differences' },
  { id: 'only', label: 'Only differences' },
] as const;
const mode = ref<(typeof modes)[number]['id']>(modes.find((item) => item.id === load('compare-mode', 'mark'))?.id ?? 'mark');
watch(mode, (value) => save('compare-mode', value));
const view = ref<'specs' | 'size'>('specs');
const showIncomplete = ref(false);

const allGroups = computed(() => compareGroups.map((group) => ({
  key: group.key,
  label: group.label,
  rows: group.rows.map((row) => {
    const values = picks.value.map((dap) => row.read(dap));
    return { key: row.key, label: row.label, values, result: picks.value.length > 1 ? compareValues(values) : 'same' };
  }),
})));
const allRows = computed(() => allGroups.value.flatMap((group) => group.rows));
const count = (result: string) => allRows.value.filter((row) => row.result === result).length;
const onlyDifferences = computed(() => mode.value === 'only' && picks.value.length > 1);
const groups = computed(() => (onlyDifferences.value
  ? allGroups.value
    .map((group) => ({ ...group, rows: group.rows.filter((row) => row.result === 'differs' || (showIncomplete.value && row.result === 'incomplete')) }))
    .filter((group) => group.rows.length)
  : allGroups.value));

/* One menu per player holds replace, remove and the link to its page. */
const editing = ref<string | null>(null);
const edited = computed(() => picks.value.find((dap) => dap.id === editing.value) ?? null);
const column = computed(() => picks.value.findIndex((dap) => dap.id === editing.value));
const bar = ref<HTMLElement | null>(null);
const menu = ref<HTMLElement | null>(null);
async function toggleMenu(id: string) {
  editing.value = editing.value === id ? null : id;
  if (!editing.value) return;
  await nextTick();
  menu.value?.querySelector('a')?.focus({ preventScroll: true });
}
async function closeMenu() {
  const id = editing.value;
  if (!id) return;
  editing.value = null;
  await nextTick();
  bar.value?.querySelector<HTMLElement>(`[data-change="${id}"]`)?.focus({ preventScroll: true });
}
async function focusColumn(index: number) {
  await nextTick();
  const buttons = bar.value?.querySelectorAll<HTMLElement>('[data-change]');
  (buttons?.[Math.min(index, buttons.length - 1)] ?? document.querySelector<HTMLElement>('.compare__head input'))?.focus({ preventScroll: true });
}
function replace(id: string, dap: Dap) {
  const index = column.value;
  compareIds.value = compareIds.value.map((item) => (item === id ? dap.id : item));
  editing.value = null;
  focusColumn(index);
}
function remove(id: string) {
  const index = column.value;
  compareIds.value = compareIds.value.filter((item) => item !== id);
  editing.value = null;
  focusColumn(index);
}
function outside(event: PointerEvent) {
  if (editing.value && !(event.target as Element).closest('.compare__menu, [data-change]')) editing.value = null;
}
onMounted(() => document.addEventListener('pointerdown', outside));
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside));

/* On phones the columns scroll sideways. The names sit in their own bar so they can stay on screen, and follow along. */
const names = ref<HTMLElement | null>(null);
const table = ref<HTMLElement | null>(null);
function follow(from: HTMLElement | null, to: HTMLElement | null) {
  if (from && to && Math.abs(from.scrollLeft - to.scrollLeft) > 1) to.scrollLeft = from.scrollLeft;
}
watch([view, compareIds], async () => {
  await nextTick();
  follow(names.value, table.value);
});
</script>

<template>
  <main class="compare" :class="`compare--${picks.length}`" :style="{ '--n': Math.max(picks.length, 1) }">
    <header class="compare__head">
      <h1>Compare<span> players</span></h1>
      <PlayerPicker v-if="picks.length < MAX_COMPARE" label="Add a player to compare" :placeholder="picks.length ? 'Add a player' : 'Search by brand or model'" @pick="compareIds = [...compareIds, $event.id]" />
    </header>

    <div v-if="!picks.length" class="empty empty--inline">
      <h2>Pick up to three players</h2>
      <p>Search above, or choose Compare on any player you’re browsing.</p>
      <a class="button button--main" href="#/">Browse all players</a>
    </div>

    <template v-else>
      <div class="compare__tools">
        <div class="segments" role="group" aria-label="View">
          <button type="button" :aria-pressed="view === 'specs'" @click="view = 'specs'">Specs</button>
          <button type="button" :aria-pressed="view === 'size'" @click="view = 'size'">Size</button>
        </div>
        <template v-if="view === 'specs' && picks.length > 1">
          <label class="select"><span class="sr-only">Differences</span><select v-model="mode"><option v-for="item in modes" :key="item.id" :value="item.id">{{ item.label }}</option></select></label>
          <p class="quiet" role="status">{{ count('differs') }} of {{ allRows.length }} differ<template v-if="count('incomplete')">, {{ count('incomplete') }} can’t be compared</template></p>
        </template>
        <p v-else-if="view === 'specs'" class="quiet">Add a second player to see what differs.</p>
      </div>
      <p class="compare__scroll-hint">Scroll sideways to see every player and specification.</p>

      <div ref="bar" class="compare__bar" @keydown.esc="closeMenu">
        <div ref="names" class="compare__names" @scroll.passive="follow(names, table)">
          <div class="compare__columns">
            <div v-for="dap in picks" :key="dap.id" class="compare__player">
              <span class="compare__photo"><ProductPhoto :key="dap.id" :dap="dap" decorative eager /></span>
              <h2><a :href="dapDetailHash(dap)"><span>{{ dap.brand }}</span> {{ dap.model }}<small v-if="dap.variant"> {{ dap.variant }}</small></a></h2>
              <button type="button" class="compare__change" :data-change="dap.id" :aria-expanded="editing === dap.id" :aria-label="`Change or remove ${dapDisplayName(dap)}`" @click="toggleMenu(dap.id)"><span>Change</span><ChevronDown :size="16" aria-hidden="true" /></button>
            </div>
          </div>
        </div>
        <div v-if="edited" ref="menu" class="compare__menu" role="group" :aria-label="dapDisplayName(edited)" :style="{ '--column': column }">
          <p>{{ dapDisplayName(edited) }}</p>
          <PlayerPicker :key="edited.id" :label="`Replace ${dapDisplayName(edited)}`" placeholder="Replace with another player" @pick="replace(edited.id, $event)" />
          <div>
            <a class="button" :href="dapDetailHash(edited)">Open its page</a>
            <button type="button" class="button" @click="remove(edited.id)">Remove</button>
          </div>
        </div>
      </div>

      <ScaleDrawing v-if="view === 'size'" :daps="picks" />
      <template v-else>
        <div ref="table" class="compare__scroll" :tabindex="picks.length > 2 ? 0 : undefined" role="region" aria-label="Specs side by side" @scroll.passive="follow(table, names)">
          <table class="compare-table" :class="{ 'is-marked': mode === 'mark' }" role="table">
            <colgroup><col /><col v-for="dap in picks" :key="dap.id" /></colgroup>
            <thead class="sr-only" role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Spec</th>
                <th v-for="dap in picks" :key="dap.id" role="columnheader" scope="col">{{ dapDisplayName(dap) }}</th>
              </tr>
            </thead>
            <tbody v-for="group in groups" :key="group.key" role="rowgroup">
              <tr class="compare-table__group" role="row"><th :colspan="picks.length + 1" role="columnheader" scope="colgroup"><span>{{ group.label }}</span></th></tr>
              <tr v-for="row in group.rows" :key="row.key" role="row" :class="row.result">
                <th role="rowheader" scope="row"><span>{{ row.label }}<span v-if="row.result === 'differs' && mode === 'mark'" class="sr-only"> (differs)</span></span></th>
                <td v-for="(value, index) in row.values" :key="picks[index].id" role="cell"><PriceText v-if="row.key === 'msrp' && value.state === 'known'" :msrp="picks[index].msrpUsd" /><SpecText v-else :value="value" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="onlyDifferences && !count('differs')" class="compare__none">No recorded values differ.</p>
        <p class="key">
          <template v-if="onlyDifferences && count('incomplete')">
            {{ count('incomplete') }} specs can’t be compared because a value is not listed or unclear.
            <button type="button" class="text-button" @click="showIncomplete = !showIncomplete">{{ showIncomplete ? 'Hide them' : 'Show them' }}</button>
          </template>
          <template v-else>“Not listed” means nothing is recorded. “?” means the record is unknown or contradicts itself. Neither counts as a difference. “No” and “None” mean it is recorded as absent.</template>
        </p>
      </template>

      <section class="compare__sources">
        <h2>Sources, reviews and shops</h2>
        <div>
          <article v-for="dap in picks" :key="dap.id">
            <h3>{{ dapDisplayName(dap) }}</h3>
            <SourceNote :dap="dap" />
            <template v-if="dap.reviewLinks.length">
              <h4>Reviews</h4>
              <ul class="links"><li v-for="link in dap.reviewLinks" :key="link.url"><a :href="link.url" target="_blank" :rel="rel">{{ link.label }}<ExternalLink :size="14" aria-hidden="true" /></a></li></ul>
            </template>
            <template v-if="dap.officialStoreUrl || dap.buyLinks.length">
              <h4>Where to buy</h4>
              <ul class="links">
                <li v-if="dap.officialStoreUrl"><a :href="dap.officialStoreUrl" target="_blank" :rel="rel">Official store<ExternalLink :size="14" aria-hidden="true" /></a></li>
                <li v-for="link in dap.buyLinks" :key="link.url"><a :href="link.url" target="_blank" :rel="rel">{{ link.label }}<ExternalLink :size="14" aria-hidden="true" /></a></li>
              </ul>
            </template>
          </article>
        </div>
      </section>
    </template>
  </main>
</template>
