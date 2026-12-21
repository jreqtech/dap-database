<script setup lang="ts">
import { filters, optionCounts, toggleOption, type FilterGroup } from '../store';
defineProps<{ group: FilterGroup }>();
</script>

<template>
  <fieldset class="options" :class="`options--${group.key}`">
    <legend class="sr-only">{{ group.label }}</legend>
    <p v-if="group.hint" class="options__hint">{{ group.hint }}</p>
    <label v-for="option in group.options" :key="option.value" class="option" :class="{ 'is-empty': !optionCounts[`${group.key}:${option.value}`] }">
      <input type="checkbox" :checked="filters[group.key].includes(option.value)" @change="toggleOption(group, option.value)" />
      <span>{{ option.label }}</span>
      <span class="option__count">{{ optionCounts[`${group.key}:${option.value}`] }}</span>
    </label>
  </fieldset>
</template>
