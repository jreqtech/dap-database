<script setup lang="ts">
import { computed } from 'vue';
import { ExternalLink } from 'lucide-vue-next';
import type { Dap } from '@app/types/dap';
import { shopRel, splitShopLinks } from '@app/utils/affiliates';

/** Where to buy a player: regular shops as buttons, affiliate shops after them as smaller, labeled text links. */
const props = defineProps<{ dap: Dap; compact?: boolean }>();
const links = computed(() => splitShopLinks(props.dap.officialStoreUrl, props.dap.buyLinks));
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
        <span>{{ links.regular.length ? 'Also at' : 'Available at' }}</span>
        <template v-for="(link, index) in links.affiliate" :key="link.url">
          <a :href="link.url" target="_blank" :rel="shopRel(link)">{{ link.label }}<ExternalLink :size="13" aria-hidden="true" /></a><span class="shops__tag">Affiliate</span><span v-if="index < links.affiliate.length - 1">,</span>
        </template>
      </p>
      <p class="shops__disclosure">Affiliate links may earn JReqTech a small commission at no extra cost to you. It helps keep the database free.</p>
    </template>
  </div>
</template>
