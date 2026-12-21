<script setup lang="ts">
import { computed } from 'vue';
import type { MixedSpecValue } from '@app/types/dap';
import { price } from '../money';

/** A list price in the chosen currency. "≈" marks a converted one, and its tooltip holds the recorded USD price. */
const props = defineProps<{ msrp: MixedSpecValue }>();
const shown = computed(() => price(props.msrp));
</script>

<template>
  <span class="price" :title="shown.approximate ? `Estimate. List price: ${shown.usd}` : undefined"><template v-if="shown.approximate"><span aria-hidden="true">≈&nbsp;</span><span class="sr-only">about </span></template>{{ shown.text }}</span>
</template>
