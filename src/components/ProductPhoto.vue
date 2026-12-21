<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Dap } from '@app/types/dap';
import { imageAltForDap, imageUrlForDap } from '@app/utils/dapDisplay';
import { photoBox } from '../scale';

/**
 * Fits a product photo, whole and centred, inside whatever box holds it (object-fit: contain).
 * The files carry different amounts of empty margin, so that margin is trimmed first.
 * Otherwise two players in identical boxes would still look unevenly sized.
 */
const props = defineProps<{ dap: Dap; decorative?: boolean; eager?: boolean }>();
const failed = ref(false);
const box = computed(() => photoBox(props.dap));
const url = computed(() => imageUrlForDap(props.dap));
const crop = computed(() => ({
  width: `${100 / box.value.w}%`,
  left: `${(-100 * box.value.x) / box.value.w}%`,
  top: `${(-100 * box.value.y) / box.value.h}%`,
}));
</script>

<template>
  <span class="photo">
    <span v-if="url && !failed" :class="['photo__fit', { 'has-backdrop': box.w > 0.99 && box.h > 0.99 }]" :style="{ '--ratio': box.w / box.h }">
      <img :src="url" :alt="decorative ? '' : imageAltForDap(dap, dap.images[0])" :style="crop" :loading="eager ? 'eager' : 'lazy'" decoding="async" @error="failed = true" />
    </span>
    <span v-else class="photo__none">No photo</span>
  </span>
</template>
