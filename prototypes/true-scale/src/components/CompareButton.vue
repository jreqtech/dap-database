<script setup lang="ts">
import { computed } from 'vue';
import { Check, Plus } from 'lucide-vue-next';
import type { Dap } from '@app/types/dap';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { compareIds, toggleCompare } from '../store';

const props = defineProps<{ dap: Dap; compact?: boolean }>();
const on = computed(() => compareIds.value.includes(props.dap.id));
</script>

<template>
  <button type="button" class="compare-button" :class="{ 'is-on': on, 'compare-button--compact': compact }" :aria-pressed="on" :aria-label="`Compare ${dapDisplayName(dap)}`" :title="on ? 'Remove from compare' : 'Add to compare'" @click="toggleCompare(dap.id)">
    <Check v-if="on" :size="15" aria-hidden="true" /><Plus v-else :size="15" aria-hidden="true" /><span v-if="!compact">{{ on ? 'Added' : 'Compare' }}</span>
  </button>
</template>
