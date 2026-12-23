<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ExternalLink, ShoppingBag } from 'lucide-vue-next';
import type { Dap } from '@app/types/dap';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { requiredDisclosures, shopRel, splitShopLinks } from '@app/utils/affiliates';

/** A shopping-bag button for catalog tiles (a bag, not a cart: nothing is added to a cart here). Disabled when no shop is listed. Opens the player's shops: plain links first, affiliate links after, labeled. */
const props = defineProps<{ dap: Dap }>();
const links = computed(() => splitShopLinks(props.dap.officialStoreUrl, props.dap.buyLinks));
const extra = computed(() => requiredDisclosures(links.value.affiliate));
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
  <div ref="root" class="buy-menu">
    <button
      type="button"
      class="buy-menu__button"
      :aria-disabled="links.regular.length ? undefined : 'true'"
      :aria-expanded="links.regular.length ? open : undefined"
      :aria-label="links.regular.length ? `Where to buy ${dapDisplayName(dap)}` : `No shops listed yet for ${dapDisplayName(dap)}`"
      :data-tip="links.regular.length ? 'Where to buy' : 'No shops listed yet'"
      @click="links.regular.length && toggle()"
    >
      <ShoppingBag :size="16" aria-hidden="true" />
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
        <p class="buy-menu__note">Only affiliate links earn JReq Tech a commission.<template v-for="text in extra" :key="text">{{ ` ${text}` }}</template></p>
      </template>
    </div>
  </div>
</template>
