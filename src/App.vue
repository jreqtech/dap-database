<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { LayoutGrid, Search, Table2, X } from 'lucide-vue-next';
import csv from '@app/data/daps.csv?raw';
import DapDetailsModal from '@app/components/DapDetailsModal.vue';
import SpreadsheetView from '@app/components/SpreadsheetView.vue';
import type { Dap } from '@app/types/dap';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { chips, clearFilters, compareHash, compareIds, dapBySlug, daps, filters, route, sort, sortById, sortOptions, grouped, groupBy, view, visible } from './store';
import CompareDock from './components/CompareDock.vue';
import ComparePage from './components/ComparePage.vue';
import CurrencyMenu from './components/CurrencyMenu.vue';
import FilterBar from './components/FilterBar.vue';
import PlayerPage from './components/PlayerPage.vue';
import PlayerTable from './components/PlayerTable.vue';
import ProductGrid from './components/ProductGrid.vue';
import SiteFooter from './components/SiteFooter.vue';
import ThemeMenu from './components/ThemeMenu.vue';

const search = ref<HTMLInputElement | null>(null);
function showResults() {
  if (route.value.name !== 'players') window.location.hash = '#/';
}
function shortcut(event: KeyboardEvent) {
  if (event.key !== '/' || event.ctrlKey || event.metaKey) return;
  if ((event.target as Element).closest('input, textarea, select')) return;
  event.preventDefault();
  search.value?.focus();
}

/* Returning to the list puts you back where you were, on the player you opened. */
let listScroll = 0;
let lastOpened = '';
const player = computed(() => (route.value.name === 'player' ? dapBySlug.get(route.value.slug) ?? null : null));
// Before the page changes: remember the position while the list is still on screen.
watch(route, (_next, previous) => {
  if (previous.name === 'players') listScroll = window.scrollY;
}, { flush: 'pre' });
// v-show reveals the list at the end of the update, after post watchers. Waiting for the whole update lets it scroll and take focus.
watch(route, async (next, previous) => {
  if (next.name === 'player') lastOpened = player.value?.id ?? '';
  await nextTick();
  if (next.name === 'players' && previous.name !== 'players') {
    window.scrollTo(0, listScroll);
    if (previous.name === 'player' && document.activeElement !== search.value) {
      document.querySelector<HTMLElement>(`[data-dap="${lastOpened}"]`)?.focus({ preventScroll: true });
    }
  } else if (next.name !== previous.name && next.name !== 'player') {
    window.scrollTo(0, 0);
  }
}, { flush: 'post' });
onMounted(() => {
  window.history.scrollRestoration = 'manual';
  window.addEventListener('keydown', shortcut);
});
onBeforeUnmount(() => window.removeEventListener('keydown', shortcut));

const baseTitle = 'DAP Database - Digital Audio Player Specs and Sources';
watch([route, player], () => {
  const name = player.value ? dapDisplayName(player.value) : '';
  document.title = name ? `${name} Specs - DAP Database` : route.value.name === 'compare' ? 'Compare players - DAP Database' : baseTitle;
  document.querySelector<HTMLMetaElement>('meta[name="description"]')!.content = name
    ? `${name} digital audio player specs, source link, verification status, and filters in DAP Database.`
    : 'A searchable database of digital audio players with specs, source links, verification status, and filters.';
}, { immediate: true });

const sortId = computed(() => `${sort.value.key}:${sort.value.direction}`);
const isListedSort = computed(() => sortOptions.some((option) => option.id === sortId.value));

/* The audit keeps the app's own component and logic. audit.css gives it the new look. */
const auditDap = ref<Dap | null>(null);
watch(route, () => { auditDap.value = null; });
function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && (char === ',' || char === '\n' || char === '\r')) {
      rows[rows.length - 1].push(cell);
      cell = '';
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      if (char !== ',') rows.push([]);
    } else {
      cell += char;
    }
  }
  rows[rows.length - 1].push(cell);
  return rows;
}
const csvRows = parseCsv(csv.trimEnd());
const rawFields = computed(() => {
  const cells = csvRows[daps.findIndex((dap) => dap.id === auditDap.value?.id) + 1] ?? [];
  return csvRows[0].map((label, index) => ({ label, value: cells[index] ?? '' }));
});
</script>

<template>
  <header class="top">
    <a class="top__name" href="#/">DAP Database</a>
    <label class="top__search">
      <Search :size="18" aria-hidden="true" /><span class="sr-only">Search players</span>
      <input ref="search" v-model="filters.search" type="search" placeholder="Search model, DAC, chip or color" @input="showResults" @keydown.enter="showResults" /><kbd aria-hidden="true">/</kbd>
    </label>
    <nav aria-label="Main">
      <a href="#/" :aria-current="route.name === 'players' || route.name === 'player' ? 'page' : undefined">Players</a>
      <a :href="compareHash" :aria-current="route.name === 'compare' ? 'page' : undefined">Compare<b v-if="compareIds.length">{{ compareIds.length }}</b></a>
      <a href="#/sheet" :aria-current="route.name === 'sheet' ? 'page' : undefined">Data sheet</a>
      <a class="top__suggest" href="https://github.com/jreqtech/dap-database/issues/new?template=missing-dap.yml" target="_blank" rel="noopener noreferrer">Suggest a player</a>
    </nav>
    <div class="top__settings"><CurrencyMenu /><ThemeMenu /></div>
  </header>

  <main v-show="route.name === 'players'" class="list" :class="{ 'has-dock': compareIds.length }">
    <h1>Digital audio players <span aria-live="polite">{{ chips.length ? `${visible.length} of ${daps.length}` : daps.length }}</span></h1>
    <div class="controls">
      <FilterBar />
      <div class="controls__view">
        <label class="select"><span>Sort</span>
          <select :value="sortId" @change="sortById(($event.target as HTMLSelectElement).value)">
            <option v-for="option in sortOptions" :key="option.id" :value="option.id">{{ option.label }}</option>
            <option v-if="!isListedSort" :value="sortId">By table column</option>
          </select>
        </label>
        <label v-if="view === 'grid' && groupBy" class="switch"><input v-model="grouped" type="checkbox" role="switch" />Group by {{ groupBy }}</label>
        <div class="segments" role="group" aria-label="View">
          <button type="button" :aria-pressed="view === 'grid'" @click="view = 'grid'"><LayoutGrid :size="16" aria-hidden="true" /><span>Grid</span></button>
          <button type="button" :aria-pressed="view === 'table'" @click="view = 'table'"><Table2 :size="16" aria-hidden="true" /><span>Table</span></button>
        </div>
      </div>
    </div>
    <div v-if="chips.length" class="chips" role="group" aria-label="Active filters">
      <button v-for="chip in chips" :key="chip.id" type="button" :aria-label="`Remove filter ${chip.label}`" @click="chip.remove()">{{ chip.label }}<X :size="14" aria-hidden="true" /></button>
      <button type="button" class="text-button" @click="clearFilters">Clear all</button>
    </div>

    <div v-if="!visible.length" class="empty">
      <h2>No players match all of these</h2>
      <p>Remove a filter above, or start over.</p>
      <button type="button" class="button button--main" @click="clearFilters">Clear all filters</button>
    </div>
    <PlayerTable v-else-if="view === 'table'" />
    <ProductGrid v-else />
  </main>

  <PlayerPage v-if="route.name === 'player'" :slug="route.slug" />
  <ComparePage v-else-if="route.name === 'compare'" />
  <div v-else-if="route.name === 'sheet'" class="audit">
    <SpreadsheetView :csv="csv" :daps="daps" @open-dap="auditDap = $event" />
    <DapDetailsModal :dap="auditDap" sheet-mode :raw-fields="rawFields" @close="auditDap = null" />
  </div>

  <SiteFooter v-if="route.name !== 'sheet'" :class="{ 'has-dock': compareIds.length && route.name !== 'compare' }" />
  <CompareDock v-if="route.name === 'players' || route.name === 'player'" />
</template>
