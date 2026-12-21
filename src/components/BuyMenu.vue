<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ChevronDown, ExternalLink } from 'lucide-vue-next';
import type { Dap } from '@app/types/dap';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { shopRel, splitShopLinks } from '@app/utils/affiliates';

/** A small Buy button for catalog tiles. Opens the player's shops: plain links first, affiliate links after, labeled. */
const props = defineProps<{ dap: Dap }>();
const links = computed(() => splitShopLinks(props.dap.officialStoreUrl, props.dap.buyLinks));
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const alignRight = ref(false);

/* Open towards whichever side has room, so the menu never runs off a phone screen. */
function toggle() {
  const box = root.value?.getBoundingClientRect();
  if (box) alignRight.value = box.left + 260 > window.innerWidth - 12;
  open.value = !open.value;
}

function outside(event: Event) {
  if (open.value && !root.value?.contains(event.target as Node)) open.value = false;
}
function escape(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) open.value = false;
}
onMounted(() => { document.addEventListener('click', outside); document.addEventListener('keydown', escape); });
onBeforeUnmount(() => { document.removeEventListener('click', outside); document.removeEventListener('keydown', escape); });
</script>

<template>
  <div v-if="links.regular.length" ref="root" class="buy-menu">
    <button type="button" class="buy-menu__button" :aria-expanded="open" :aria-label="`Where to buy ${dapDisplayName(dap)}`" @click="toggle">
      Buy<ChevronDown :size="14" aria-hidden="true" />
    </button>
    <div v-if="open" class="buy-menu__panel" :class="{ 'buy-menu__panel--right': alignRight }">
      <ul>
        <li v-for="link in links.regular" :key="link.url"><a :href="link.url" target="_blank" :rel="shopRel(link)">{{ link.label }}<ExternalLink :size="13" aria-hidden="true" /></a></li>
      </ul>
      <template v-if="links.affiliate.length">
        <p class="buy-menu__label">Support the site<span class="shops__tag">Affiliate links</span></p>
        <ul>
          <li v-for="link in links.affiliate" :key="link.url"><a :href="link.url" target="_blank" :rel="shopRel(link)">{{ link.label }}<ExternalLink :size="13" aria-hidden="true" /></a></li>
        </ul>
        <p class="buy-menu__note">Only affiliate links earn JReqTech a commission.</p>
      </template>
    </div>
  </div>
  <!-- Holds Buy's place so Compare sits in the same spot on every tile. -->
  <span v-else class="buy-menu__none">No shops</span>
</template>
