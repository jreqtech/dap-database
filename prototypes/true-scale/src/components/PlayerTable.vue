<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3, GripVertical, X } from 'lucide-vue-next';
import type { Dap, SortKey } from '@app/types/dap';
import { getStatusBadgeMeta, getVerificationBadgeMeta } from '@app/utils/dapDisplay';
import { dapDetailHash } from '@app/utils/slugs';
import { balanced44, readSpec, type SpecKey } from '../specs';
import { cleanPresets, MAX_NAME, savePreset } from '../presets';
import { load, save } from '../storage';
import { shownCurrency } from '../money';
import { cycleSort, sort, visible } from '../store';
import CompareButton from './CompareButton.vue';
import Ports from './Ports.vue';
import PriceText from './PriceText.vue';
import ProductPhoto from './ProductPhoto.vue';
import SpecText from './SpecText.vue';

type Id = 'image' | 'brand' | 'model' | 'year' | 'msrp' | 'battery' | 'balanced' | 'os' | 'ram' | 'storage' | 'storageExpansion' | 'dac' | 'soc' | 'outputs' | 'status' | 'source';
interface Column { id: Id; label: string; width: number; number?: boolean; sortKey?: SortKey; required?: boolean; spec?: SpecKey; plain?: (dap: Dap) => string }

const MAX = 10;
const columns: Column[] = [
  { id: 'image', label: 'Photo', width: 76, required: true },
  { id: 'brand', label: 'Brand', width: 128, sortKey: 'brand', plain: (dap) => dap.brand },
  { id: 'model', label: 'Model', width: 210, sortKey: 'model', required: true },
  { id: 'year', label: 'Year', width: 76, number: true, sortKey: 'releaseYear', spec: 'year' },
  { id: 'msrp', label: 'Price', width: 100, number: true, sortKey: 'msrpUsd', spec: 'msrp' },
  { id: 'battery', label: 'Battery', width: 116, number: true, sortKey: 'batteryMah', spec: 'battery' },
  { id: 'balanced', label: '4.4 mm', width: 104, sortKey: 'has44mm' },
  { id: 'os', label: 'System', width: 180, spec: 'os' },
  { id: 'ram', label: 'RAM', width: 100, number: true, sortKey: 'ramGb', spec: 'ram' },
  { id: 'storage', label: 'Storage', width: 100, number: true, sortKey: 'storageGb', spec: 'storage' },
  { id: 'storageExpansion', label: 'Memory card', width: 170, sortKey: 'storageExpansionMax', spec: 'card' },
  { id: 'dac', label: 'DAC', width: 220, spec: 'dac' },
  { id: 'soc', label: 'Processor', width: 180, spec: 'soc' },
  { id: 'outputs', label: 'Outputs, mm', width: 200 },
  { id: 'status', label: 'Availability', width: 124, sortKey: 'status' },
  { id: 'source', label: 'Source', width: 110, sortKey: 'verificationStatus' },
];
const byId = new Map(columns.map((column) => [column.id, column]));
const allIds = columns.map((column) => column.id);
const presets: Array<{ id: string; label: string; columns: Id[] }> = [
  { id: 'overview', label: 'Overview', columns: ['image', 'brand', 'model', 'year', 'msrp', 'battery', 'balanced', 'os', 'ram', 'storage'] },
  { id: 'audio', label: 'Audio', columns: ['image', 'brand', 'model', 'dac', 'outputs', 'balanced', 'battery', 'source'] },
  { id: 'hardware', label: 'Hardware', columns: ['image', 'brand', 'model', 'soc', 'os', 'ram', 'storage', 'storageExpansion', 'battery', 'year'] },
  { id: 'compact', label: 'Compact', columns: ['image', 'brand', 'model', 'year', 'msrp', 'source'] },
];
const complete = (ids: Id[]) => [...ids, ...allIds.filter((id) => !ids.includes(id))];
const known = (ids: unknown): Id[] => (Array.isArray(ids) ? [...new Set(ids.filter((id): id is Id => byId.has(id)))] : []);

const withRequired = (ids: Id[]) => [...new Set<Id>([...ids, 'image', 'model'])].slice(0, MAX);

const stored = load<{ shown?: unknown; order?: unknown; preset?: string }>('columns', {});
const shown = ref<Id[]>(known(stored.shown).length ? [...new Set<Id>(['image', 'model', ...known(stored.shown)])].slice(0, MAX) : presets[0].columns);
const order = ref<Id[]>(complete(known(stored.order).length ? known(stored.order) : presets[0].columns));
const preset = ref(typeof stored.preset === 'string' ? stored.preset : 'overview');
const editing = ref(false);
const dragged = ref<Id | null>(null);
watch([shown, order, preset], () => save('columns', { shown: shown.value, order: order.value, preset: preset.value }));

// Converted prices can be much longer, such as "≈ Rp 73,661,580".
const widthOf = (column: Column) => (column.id === 'msrp' && shownCurrency.value !== 'USD' ? 160 : column.width);
const current = computed(() => order.value.filter((id) => shown.value.includes(id)).map((id) => ({ ...byId.get(id)!, width: widthOf(byId.get(id)!) })));
const minWidth = computed(() => current.value.reduce((sum, column) => sum + column.width, 56));

function usePreset(id: string) {
  const next = allPresets.value.find((item) => item.id === id) ?? presets[0];
  preset.value = next.id;
  shown.value = [...next.columns];
  order.value = complete(next.columns);
}

/* Saved sets sit beside the built-in ones. */
const saved = ref(cleanPresets<Id>(load<unknown>('column-presets', []), (ids) => (known(ids).length ? withRequired(known(ids)) : [])));
watch(saved, (value) => save('column-presets', value));
const allPresets = computed(() => [...presets, ...saved.value.map((item) => ({ id: `saved:${item.name}`, label: item.name, columns: item.columns }))]);
const newName = ref('');
const nameError = ref('');
const nameInput = ref<HTMLInputElement | null>(null);
function saveCurrent() {
  const result = savePreset(saved.value, newName.value, current.value.map((column) => column.id), presets.map((item) => item.label));
  nameError.value = result.error;
  if (result.error) {
    nameInput.value?.focus();
    return;
  }
  const name = newName.value.trim().replace(/\s+/g, ' ').toLowerCase();
  saved.value = result.list;
  newName.value = '';
  preset.value = `saved:${result.list.find((item) => item.name.toLowerCase() === name)!.name}`;
}
function deleteSaved(name: string) {
  saved.value = saved.value.filter((item) => item.name !== name);
  nameError.value = '';
  // The columns stay as they are. They just no longer belong to a set.
  if (preset.value === `saved:${name}`) preset.value = 'custom';
  nameInput.value?.focus();
}
function toggle(id: Id) {
  if (byId.get(id)?.required) return;
  if (shown.value.includes(id)) shown.value = shown.value.filter((item) => item !== id);
  else if (shown.value.length < MAX) shown.value = [...shown.value, id];
  preset.value = 'custom';
}
function shift(id: Id, by: -1 | 1) {
  const next = [...order.value];
  const from = next.indexOf(id);
  const to = from + by;
  if (to < 0 || to >= next.length) return;
  [next[from], next[to]] = [next[to], next[from]];
  order.value = next;
  preset.value = 'custom';
}
function startDrag(id: Id, event: DragEvent) {
  dragged.value = id;
  event.dataTransfer?.setData('text/plain', id);
}
function drop(target: Id) {
  if (dragged.value && dragged.value !== target) {
    const next = order.value.filter((id) => id !== dragged.value);
    next.splice(next.indexOf(target), 0, dragged.value);
    order.value = next;
    preset.value = 'custom';
  }
  dragged.value = null;
}
const ariaSort = (column: Column) => (sort.value.key !== column.sortKey ? 'none' : sort.value.direction === 'asc' ? 'ascending' : 'descending');
</script>

<template>
  <section class="table-view" aria-label="Player table">
    <div class="table-tools">
      <div class="segments" role="group" aria-label="Column sets">
        <button v-for="item in allPresets" :key="item.id" type="button" :aria-pressed="preset === item.id" @click="usePreset(item.id)">{{ item.label }}</button>
      </div>
      <button type="button" class="button" :aria-expanded="editing" @click="editing = !editing"><Columns3 :size="16" aria-hidden="true" />Edit columns</button>
      <button v-if="preset !== 'overview'" type="button" class="button button--plain" @click="usePreset('overview')">Reset</button>
    </div>
    <div v-if="editing" class="column-editor">
      <p>{{ current.length }} of {{ MAX }} columns shown. Drag to reorder, or use the arrows.</p>
      <ul>
        <li
          v-for="(id, index) in order"
          :key="id"
          draggable="true"
          :class="{ 'is-on': shown.includes(id), 'is-dragged': dragged === id }"
          @dragstart="startDrag(id, $event)"
          @dragover.prevent
          @drop.prevent="drop(id)"
          @dragend="dragged = null"
        >
          <GripVertical :size="15" aria-hidden="true" />
          <label><input type="checkbox" :checked="shown.includes(id)" :disabled="byId.get(id)!.required || (!shown.includes(id) && shown.length >= MAX)" @change="toggle(id)" />{{ byId.get(id)!.label }}</label>
          <button type="button" class="icon-button" :disabled="index === 0" :aria-label="`Move ${byId.get(id)!.label} left`" @click="shift(id, -1)"><ChevronLeft :size="16" aria-hidden="true" /></button>
          <button type="button" class="icon-button" :disabled="index === order.length - 1" :aria-label="`Move ${byId.get(id)!.label} right`" @click="shift(id, 1)"><ChevronRight :size="16" aria-hidden="true" /></button>
        </li>
      </ul>
      <form class="column-editor__save" @submit.prevent="saveCurrent">
        <label>Save as a set <input ref="nameInput" v-model="newName" type="text" :maxlength="MAX_NAME" autocomplete="off" placeholder="Name" :aria-invalid="Boolean(nameError)" aria-describedby="column-set-error" @input="nameError = ''" /></label>
        <button type="submit" class="button">Save</button>
        <span v-for="item in saved" :key="item.name" class="column-editor__saved">{{ item.name }}<button type="button" class="icon-button" :aria-label="`Delete the ${item.name} set`" @click="deleteSaved(item.name)"><X :size="15" aria-hidden="true" /></button></span>
        <p id="column-set-error" role="status">{{ nameError }}</p>
      </form>
    </div>

    <div class="table-scroll" tabindex="0" role="region" aria-label="Player specifications, scrolls sideways">
      <table class="player-table" :style="{ minWidth: `${minWidth}px` }">
        <colgroup><col v-for="column in current" :key="column.id" :style="{ width: `${column.width}px` }" /><col style="width: 56px" /></colgroup>
        <thead>
          <tr>
            <th v-for="column in current" :key="column.id" scope="col" :class="{ number: column.number, model: column.id === 'model' }" :aria-sort="column.sortKey ? ariaSort(column) : undefined">
              <button v-if="column.sortKey" type="button" @click="cycleSort(column.sortKey)">
                {{ column.label }}
                <ArrowUp v-if="ariaSort(column) === 'ascending'" :size="14" aria-hidden="true" />
                <ArrowDown v-else-if="ariaSort(column) === 'descending'" :size="14" aria-hidden="true" />
              </button>
              <template v-else>{{ column.label }}</template>
            </th>
            <th scope="col"><span class="sr-only">Compare</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="dap in visible" :key="dap.id">
            <template v-for="column in current" :key="column.id">
              <th v-if="column.id === 'model'" scope="row" class="model">
                <a :href="dapDetailHash(dap)" :data-dap="dap.id">{{ dap.model }}<small v-if="dap.variant">{{ dap.variant }}</small></a>
                <span v-if="!shown.includes('status') && dap.status.toLowerCase() !== 'active'" class="status" :class="`status--${dap.status.toLowerCase()}`" :title="getStatusBadgeMeta(dap.status).title">{{ dap.status }}</span>
              </th>
              <td v-else-if="column.id === 'image'" class="thumb"><a :href="dapDetailHash(dap)" tabindex="-1" aria-hidden="true"><ProductPhoto :dap="dap" decorative /></a></td>
              <td v-else-if="column.id === 'balanced'"><SpecText :value="balanced44(dap)" /></td>
              <td v-else-if="column.id === 'outputs'"><Ports :dap="dap" /></td>
              <td v-else-if="column.id === 'status'"><span :title="getStatusBadgeMeta(dap.status).title">{{ getStatusBadgeMeta(dap.status).label }}</span></td>
              <td v-else-if="column.id === 'source'"><span :title="getVerificationBadgeMeta(dap.verificationStatus).title">{{ getVerificationBadgeMeta(dap.verificationStatus).label }}</span></td>
              <td v-else-if="column.id === 'msrp' && readSpec('msrp', dap).state === 'known'" class="number"><PriceText :msrp="dap.msrpUsd" /></td>
              <td v-else-if="column.spec" :class="{ number: column.number }" :title="readSpec(column.spec, dap).text"><SpecText :value="readSpec(column.spec, dap)" /></td>
              <td v-else :title="column.plain!(dap)">{{ column.plain!(dap) }}</td>
            </template>
            <td><CompareButton :dap="dap" compact /></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
