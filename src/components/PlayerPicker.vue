<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import type { Dap } from '@app/types/dap';
import { hasValue } from '@app/utils/formatters';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { compareIds, daps } from '../store';
import PriceText from './PriceText.vue';
import ProductPhoto from './ProductPhoto.vue';

const props = defineProps<{ label: string; placeholder: string }>();
const emit = defineEmits<{ pick: [dap: Dap] }>();
const id = useId();
const query = ref('');
const open = ref(false);
const active = ref(0);
const LIMIT = 10;
const flat = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim();
const tight = (value: string) => flat(value).replace(/\s/g, '');

function score(dap: Dap, term: string): number {
  const name = flat(dapDisplayName(dap));
  const model = flat(dap.model);
  if (name === term || model === term) return 0;
  if (name.startsWith(term) || model.startsWith(term)) return 1;
  if ([dap.brand, dap.model, dap.variant].some((value) => flat(value).includes(term))) return 2;
  return name.includes(term) || tight(name).includes(tight(term)) ? 3 : 99;
}
const found = computed(() => {
  const term = flat(query.value);
  if (!term) return [];
  return daps
    .filter((dap) => !compareIds.value.includes(dap.id))
    .map((dap) => ({ dap, rank: score(dap, term) }))
    .filter((item) => item.rank < 99)
    .sort((a, b) => a.rank - b.rank || dapDisplayName(a.dap).localeCompare(dapDisplayName(b.dap)));
});
const results = computed(() => found.value.slice(0, LIMIT));
const message = computed(() => {
  if (!found.value.length) return 'No matching players';
  if (found.value.length > LIMIT) return `First ${LIMIT} of ${found.value.length} matches`;
  return `${found.value.length} ${found.value.length === 1 ? 'match' : 'matches'}`;
});
watch(query, () => {
  active.value = 0;
  open.value = Boolean(query.value.trim());
});

function pick(dap: Dap) {
  emit('pick', dap);
  query.value = '';
  open.value = false;
}
function keys(event: KeyboardEvent) {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    open.value = Boolean(query.value.trim());
    active.value = Math.max(0, Math.min(results.value.length - 1, active.value + (event.key === 'ArrowDown' ? 1 : -1)));
  } else if (event.key === 'Enter' && open.value && results.value[active.value]) {
    event.preventDefault();
    pick(results.value[active.value].dap);
  } else if (event.key === 'Escape') {
    open.value = false;
  }
}
</script>

<template>
  <div class="picker" @focusout="open = false">
    <input
      v-model="query"
      type="search"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-label="props.label"
      :placeholder="props.placeholder"
      :aria-expanded="open"
      :aria-controls="`${id}-list`"
      :aria-activedescendant="open && results.length ? `${id}-${active}` : undefined"
      @focus="open = Boolean(query.trim())"
      @keydown="keys"
    />
    <div v-if="open" class="picker__panel">
      <p role="status">{{ message }}</p>
      <ul :id="`${id}-list`" role="listbox" :aria-label="props.label">
        <li v-for="(item, index) in results" :id="`${id}-${index}`" :key="item.dap.id" role="option" :aria-selected="index === active" @pointerdown.prevent @mousedown.prevent @mouseenter="active = index" @click="pick(item.dap)">
          <span class="picker__photo"><ProductPhoto :dap="item.dap" decorative /></span>
          <span>
            <b>{{ dapDisplayName(item.dap) }}</b>
            <small>{{ hasValue(item.dap.releaseYear) ? item.dap.releaseYear : 'Year not listed' }}, <PriceText v-if="hasValue(item.dap.msrpUsd)" :msrp="item.dap.msrpUsd" /><template v-else>no listed price</template></small>
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
