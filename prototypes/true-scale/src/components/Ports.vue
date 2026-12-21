<script setup lang="ts">
import { computed } from 'vue';
import type { Dap } from '@app/types/dap';
import { headphoneOutputs, headphonePorts } from '../specs';

/** Each ring is drawn at its jack's relative diameter. `named` adds what the jack is for. */
const props = defineProps<{ dap: Dap; named?: boolean }>();
const ports = computed(() => headphonePorts(props.dap));
</script>

<template>
  <span class="ports">
    <span v-for="port in ports" :key="port.size" class="port">
      <i :style="{ '--jack': port.size }" aria-hidden="true" /><template v-if="named"><b>{{ port.size }} mm</b> {{ port.label }}</template><template v-else>{{ port.size }}<span class="sr-only"> mm {{ port.label }}</span></template>
    </span>
    <span v-if="!ports.length" class="quiet">{{ headphoneOutputs(dap).state === 'no' ? 'No headphone output' : 'Not listed' }}</span>
  </span>
</template>
