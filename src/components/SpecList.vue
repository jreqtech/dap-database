<script setup lang="ts">
import type { Dap } from '@app/types/dap';
import type { SpecGroup } from '../specs';
import SpecText from './SpecText.vue';

defineProps<{ group: SpecGroup; dap: Dap }>();
</script>

<template>
  <section :id="`specs-${group.key}`" class="spec-list">
    <h2 tabindex="-1">{{ group.label }}</h2>
    <dl>
      <div v-for="row in group.rows" :key="row.key">
        <dt>{{ row.label }}</dt>
        <dd><SpecText :value="row.read(dap)" /></dd>
      </div>
    </dl>
  </section>
</template>
