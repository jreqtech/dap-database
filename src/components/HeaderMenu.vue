<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

/** A header button with a small panel. It opens on the element marked data-autofocus, and Esc returns to the button. */
defineProps<{ label: string }>();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);

async function toggle() {
  open.value = !open.value;
  if (!open.value) return;
  await nextTick();
  root.value?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
}
function close() {
  open.value = false;
  button.value?.focus();
}
function escape(event: KeyboardEvent) {
  if (!open.value) return;
  event.stopPropagation(); // On a player page, Esc would otherwise also leave the page.
  close();
}
function blur(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (next && !root.value?.contains(next)) open.value = false;
}
function outside(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}
onMounted(() => document.addEventListener('pointerdown', outside));
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside));
</script>

<template>
  <div ref="root" class="header-menu" @focusout="blur" @keydown.esc="escape">
    <button ref="button" type="button" :aria-expanded="open" :aria-label="label" :title="label" @click="toggle"><slot name="button" /></button>
    <div v-if="open" class="header-menu__panel"><slot :close="close" /></div>
  </div>
</template>
