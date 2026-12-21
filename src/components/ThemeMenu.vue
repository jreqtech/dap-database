<script setup lang="ts">
import { computed } from 'vue';
import { Monitor, Moon, Sun } from 'lucide-vue-next';
import { themeChoice, themeChoices } from '../theme';
import HeaderMenu from './HeaderMenu.vue';

const icons = { system: Monitor, light: Sun, dark: Moon };
const current = computed(() => themeChoices.find((item) => item.id === themeChoice.value)!.label);
</script>

<template>
  <HeaderMenu class="theme-menu" :label="`Theme: ${current}`">
    <template #button><component :is="icons[themeChoice]" :size="18" aria-hidden="true" /></template>
    <fieldset>
      <legend class="sr-only">Theme</legend>
      <label v-for="item in themeChoices" :key="item.id" class="option">
        <input v-model="themeChoice" type="radio" name="theme" :value="item.id" :data-autofocus="item.id === themeChoice ? '' : undefined" />
        <component :is="icons[item.id]" :size="17" aria-hidden="true" />{{ item.label }}
      </label>
    </fieldset>
  </HeaderMenu>
</template>
