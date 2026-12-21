<script setup lang="ts">
import { computed } from 'vue';
import type { Dap } from '@app/types/dap';
import { hasValue } from '@app/utils/formatters';
import { getStatusBadgeMeta } from '@app/utils/dapDisplay';
import { dapDetailHash } from '@app/utils/slugs';
import { outputsShort, readSpec } from '../specs';
import { price } from '../money';
import { compareIds, shelves, visible } from '../store';
import BuyMenu from './BuyMenu.vue';
import CompareButton from './CompareButton.vue';
import PriceText from './PriceText.vue';
import ProductPhoto from './ProductPhoto.vue';

const dacOf = (dap: Dap) => {
  const value = readSpec('dac', dap);
  return value.state === 'missing' ? 'DAC not listed' : value.text;
};
/* Converted prices can be too long to sit beside the button. Every tile then stacks the two, so rows still line up. */
const priceWidth = computed(() => {
  const converted = visible.value.map((dap) => price(dap.msrpUsd)).filter((item) => item.approximate);
  if (!converted.length) return undefined;
  const longest = Math.max(...converted.map((item) => item.text.length));
  return longest > 14 ? 'very-long' : longest > 9 ? 'long' : 'medium';
});
</script>

<template>
  <div class="catalog" :data-prices="priceWidth">
    <section v-for="(shelf, index) in shelves" :key="`${shelf.name}-${index}`" class="shelf">
      <h2 v-if="shelf.name" class="shelf__name">{{ shelf.name }} <span>{{ shelf.daps.length }}</span></h2>
      <ul class="grid">
        <li v-for="dap in shelf.daps" :key="dap.id" class="tile" :class="{ 'is-picked': compareIds.includes(dap.id), 'is-discontinued': dap.status.toLowerCase() === 'discontinued' }">
          <div class="tile__photo">
            <ProductPhoto :dap="dap" decorative />
            <span v-if="dap.status.toLowerCase() !== 'active'" class="status" :class="`status--${dap.status.toLowerCase()}`" :title="getStatusBadgeMeta(dap.status).title">{{ dap.status }}</span>
          </div>
          <p class="tile__top"><span>{{ dap.brand }}</span><span>{{ hasValue(dap.releaseYear) ? dap.releaseYear : '' }}</span></p>
          <h3 class="tile__name"><a :href="dapDetailHash(dap)" :data-dap="dap.id"><span class="sr-only">{{ dap.brand }} </span>{{ dap.model }}<small v-if="dap.variant"> {{ dap.variant }}</small></a></h3>
          <p class="tile__specs">
            <span>{{ dacOf(dap) }}</span>
            <span>{{ outputsShort(dap).text }}</span>
          </p>
          <div class="tile__foot">
            <strong v-if="hasValue(dap.msrpUsd)"><PriceText :msrp="dap.msrpUsd" /></strong><span v-else class="quiet">No price</span>
            <span class="tile__actions"><BuyMenu :dap="dap" /><CompareButton :dap="dap" /></span>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
