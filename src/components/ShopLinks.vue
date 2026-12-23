<script setup lang="ts">
import { computed } from 'vue';
import { ExternalLink } from 'lucide-vue-next';
import type { Dap } from '@app/types/dap';
import { requiredDisclosures, shopRel, splitShopLinks } from '@app/utils/affiliates';

/** Where to buy a player: every shop as a plain button, then the affiliate versions as smaller, labeled text links. */
const props = defineProps<{ dap: Dap; compact?: boolean }>();
const links = computed(() => splitShopLinks(props.dap.officialStoreUrl, props.dap.buyLinks));
const extra = computed(() => requiredDisclosures(links.value.affiliate));
</script>

<template>
  <div class="shops" :class="{ 'shops--compact': compact }">
    <ul v-if="links.regular.length" class="shops__main">
      <li v-for="link in links.regular" :key="link.url">
        <a :class="compact ? undefined : 'button'" :href="link.url" target="_blank" :rel="shopRel(link)">{{ link.label }}<ExternalLink :size="compact ? 14 : 15" aria-hidden="true" /></a>
      </li>
    </ul>
    <template v-if="links.affiliate.length">
      <p class="shops__affiliate">
        <span>Support the site<span class="shops__tag">Affiliate links</span></span>
        <a v-for="link in links.affiliate" :key="link.url" :href="link.url" target="_blank" :rel="shopRel(link)">{{ link.label }}<ExternalLink :size="13" aria-hidden="true" /></a>
      </p>
      <p class="shops__disclosure">Only the affiliate links earn JReq Tech a commission, at no extra cost to you. All other shop links are plain.<template v-for="text in extra" :key="text">{{ ` ${text}` }}</template></p>
    </template>
  </div>
</template>
