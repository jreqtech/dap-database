<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-vue-next';
import { chips, clearFilters, filterGroups, filters, groupBy, grouped, rangeLabel, scales, view, visible, type FilterGroup, type Scale } from '../store';
import FilterOptions from './FilterOptions.vue';
import RangeFilter from './RangeFilter.vue';

/* The five most used filters get a menu in the bar. The panel holds all of them. */
type Item = { key: string; label: string; scale?: Scale; group?: FilterGroup };
const scaleItem = (key: Scale['key']): Item => { const scale = scales.find((item) => item.key === key)!; return { key, label: scale.label, scale }; };
const groupItem = (group: FilterGroup): Item => ({ key: group.key, label: group.label, group });
const [brand, outputs, system, ...rest] = filterGroups.map(groupItem);
const inBar = [scaleItem('price'), scaleItem('year'), brand, outputs, system];
const inPanelOnly = [scaleItem('size'), scaleItem('storage'), scaleItem('ram'), ...rest];
const everything = [...inBar, ...inPanelOnly];
const countOf = (item: Item) => (item.group ? filters.value[item.group.key].length : rangeLabel(item.scale!) ? 1 : 0);
const extraCount = computed(() => inPanelOnly.reduce((sum, item) => sum + countOf(item), 0));

const open = ref<string | null>(null);
const root = ref<HTMLElement | null>(null);
const sheet = ref<HTMLDialogElement | null>(null);

function closeOnOutside(event: PointerEvent) {
  if (open.value && !(event.target as Element).closest?.('.filter-menu')) open.value = null;
}
function closeOnEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value) return;
  const key = open.value;
  open.value = null;
  nextTick(() => root.value?.querySelector<HTMLElement>(`[data-menu="${key}"]`)?.focus());
}
function closeOnBlur(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (next && !(event.currentTarget as HTMLElement).contains(next)) open.value = null;
}
onMounted(() => {
  document.addEventListener('pointerdown', closeOnOutside);
  document.addEventListener('keydown', closeOnEscape);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeOnOutside);
  document.removeEventListener('keydown', closeOnEscape);
});

/* On phones the panel is a bottom sheet. Swipe its header down to close it. */
let startY: number | null = null;
function swipeStart(event: PointerEvent) {
  startY = event.clientY;
}
function swipeCancel() {
  startY = null;
}
function swipeEnd(event: PointerEvent) {
  if (startY !== null && event.clientY - startY > 60) sheet.value?.close();
  startY = null;
}
</script>

<template>
  <div ref="root" class="filters">
    <div class="filters__menus">
      <div v-for="item in inBar" :key="item.key" class="filter-menu" @focusout="closeOnBlur">
        <button type="button" :data-menu="item.key" :aria-expanded="open === item.key" :class="{ 'is-set': countOf(item) }" @click="open = open === item.key ? null : item.key">
          {{ item.label }}<b v-if="item.group && countOf(item)">{{ countOf(item) }}<span class="sr-only"> selected</span></b>
          <ChevronDown :size="15" aria-hidden="true" />
        </button>
        <div v-if="open === item.key" class="filter-menu__panel" :class="`filter-menu__panel--${item.key}`"><FilterOptions v-if="item.group" :group="item.group" /><RangeFilter v-else :scale-key="item.scale!.key" /></div>
      </div>
    </div>
    <button class="filters__open" type="button" @click="sheet?.showModal()"><SlidersHorizontal :size="16" aria-hidden="true" /><span class="filters__wide">All filters<b v-if="extraCount">{{ extraCount }}</b></span><span class="filters__narrow">Filters<b v-if="chips.length">{{ chips.length }}</b></span></button>

    <dialog ref="sheet" class="filter-sheet" aria-label="Filters" @click.self="sheet?.close()">
      <div class="filter-sheet__inner">
        <header @pointerdown="swipeStart" @pointerup="swipeEnd" @pointercancel="swipeCancel">
          <h2>Filters</h2>
          <button type="button" class="icon-button" aria-label="Close filters" @click="sheet?.close()"><X :size="20" aria-hidden="true" /></button>
        </header>
        <div class="filter-sheet__body">
          <label v-if="view === 'grid' && groupBy" class="switch filter-sheet__group"><input v-model="grouped" type="checkbox" role="switch" />Group by {{ groupBy }}</label>
          <details v-for="item in everything" :key="item.key" :open="countOf(item) > 0">
            <summary>{{ item.label }}<b v-if="countOf(item)">{{ item.group ? countOf(item) : rangeLabel(item.scale!) }}</b><ChevronDown :size="17" aria-hidden="true" /></summary>
            <FilterOptions v-if="item.group" :group="item.group" /><RangeFilter v-else :scale-key="item.scale!.key" />
          </details>
        </div>
        <footer>
          <button type="button" class="button" :disabled="!chips.length" @click="clearFilters">Clear all</button>
          <button type="button" class="button button--main" @click="sheet?.close()">Show {{ visible.length }} {{ visible.length === 1 ? 'player' : 'players' }}</button>
        </footer>
      </div>
    </dialog>
  </div>
</template>
