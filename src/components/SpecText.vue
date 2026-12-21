<script setup lang="ts">
import type { SpecValue } from '../specs';

/** One spec value. Recorded, unsupported, missing and unclear values each look different, and each says so in words. */
defineProps<{ value: SpecValue }>();
</script>

<template>
  <span class="value" :class="`value--${value.state}`">{{ value.text }}<small v-if="value.hint">{{ value.hint }}</small></span>
</template>
