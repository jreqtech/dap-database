<script setup lang="ts">
import { computed } from 'vue';
import { X } from 'lucide-vue-next';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { compareHash, compareIds, compareNotice, dapById, MAX_COMPARE, toggleCompare } from '../store';
import ProductPhoto from './ProductPhoto.vue';
const picks = computed(() => compareIds.value.map((id) => dapById.get(id)!));
</script>

<template>
  <aside v-if="picks.length" class="dock" aria-label="Players to compare">
    <p class="dock__notice" role="status">{{ compareNotice }}</p>
    <ul>
      <li v-for="dap in picks" :key="dap.id">
        <ProductPhoto :dap="dap" decorative /><span>{{ dapDisplayName(dap) }}</span>
        <button type="button" class="icon-button" :aria-label="`Remove ${dapDisplayName(dap)} from compare`" @click="toggleCompare(dap.id)"><X :size="16" aria-hidden="true" /></button>
      </li>
    </ul>
    <div class="dock__actions">
      <button type="button" class="button button--plain" @click="compareIds = []">Clear</button>
      <a v-if="picks.length >= 2" class="button button--compare" :href="compareHash">Open compare</a>
      <span v-else class="dock__wait">Select 1 more to compare</span>
      <span v-if="picks.length < MAX_COMPARE" class="dock__room">Room for {{ MAX_COMPARE - picks.length }} more</span>
    </div>
  </aside>
</template>
