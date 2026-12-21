<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Dap } from '@app/types/dap';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { CARD, sizeOf, type Size } from '../scale';
import { load, save } from '../store';

const props = defineProps<{ daps: Dap[] }>();
const actual = ref(false);
const screenMm = ref(load('px-per-mm', 96 / 25.4));
watch(screenMm, (value) => save('px-per-mm', value));

const items = computed(() => props.daps
  .map((dap) => ({ id: dap.id, name: dapDisplayName(dap), size: sizeOf(dap) }))
  .filter((item): item is { id: string; name: string; size: Size } => item.size !== null));

const root = ref<HTMLElement | null>(null);
const room = ref(400);
let observer: ResizeObserver | null = null;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => { room.value = entry.contentRect.width; });
  observer.observe(root.value!);
});
onBeforeUnmount(() => observer?.disconnect());

const GAP = 24;
const fitted = computed(() => {
  const wide = items.value.reduce((sum, { size }) => sum + size.width + size.depth, CARD.width);
  const tall = Math.max(CARD.height, ...items.value.map(({ size }) => size.height));
  const gaps = items.value.length * (GAP + 8);
  return Math.max(0.5, Math.min((room.value - gaps - 4) / wide, (items.value.length > 1 ? 250 : 190) / tall, 2.4));
});
const mm = computed(() => (actual.value ? screenMm.value : fitted.value));
const round = (value: number) => Number(value.toFixed(1));
</script>

<template>
  <div class="drawing">
    <div class="segments" role="group" aria-label="Drawing size">
      <button type="button" :aria-pressed="!actual" @click="actual = false">Fit</button>
      <button type="button" :aria-pressed="actual" @click="actual = true">Actual size</button>
    </div>
    <div ref="root" class="drawing__scroll" tabindex="0" role="region" aria-label="Size drawing">
      <div class="drawing__row" :style="{ '--mm': `${mm}px`, gap: `${GAP}px` }">
        <figure v-for="item in items" :key="item.id">
          <div class="drawing__views">
            <span class="drawing__front" :style="{ '--w': item.size.width, '--h': item.size.height }" />
            <span class="drawing__side" :style="{ '--w': item.size.depth, '--h': item.size.height }" />
          </div>
          <figcaption>
            <b v-if="items.length > 1">{{ item.name }}</b>
            {{ round(item.size.height) }} × {{ round(item.size.width) }} × {{ round(item.size.depth) }} mm
          </figcaption>
        </figure>
        <figure class="drawing__card">
          <div class="drawing__views"><span class="drawing__front" :style="{ '--w': CARD.width, '--h': CARD.height }" /></div>
          <figcaption><b v-if="items.length > 1">Bank card</b><template v-else>Bank card</template></figcaption>
        </figure>
      </div>
    </div>
    <label v-if="actual" class="drawing__calibrate">
      Hold a bank card to the screen and adjust until it matches the outline
      <input v-model.number="screenMm" type="range" min="2.5" max="9" step="0.02" />
    </label>
    <p class="quiet">Front and side, drawn from the listed dimensions with the longest side as height.</p>
  </div>
</template>
