<script setup lang="ts">
import type { Dap } from '@app/types/dap';
import { formatCompactPrice, hasValue } from '@app/utils/formatters';
import { getStatusBadgeMeta } from '@app/utils/dapDisplay';
import { dapDetailHash } from '@app/utils/slugs';
import { outputsShort, readSpec } from '../specs';
import { compareIds, shelves } from '../store';
import CompareButton from './CompareButton.vue';
import ProductPhoto from './ProductPhoto.vue';

const dacOf = (dap: Dap) => {
  const value = readSpec('dac', dap);
  return value.state === 'missing' ? 'DAC not listed' : value.text;
};
</script>

<template>
  <div class="catalog">
    <section v-for="(shelf, index) in shelves" :key="`${shelf.name}-${index}`" class="shelf">
      <h2 v-if="shelf.name" class="shelf__name">{{ shelf.name }} <span>{{ shelf.daps.length }}</span></h2>
      <ul class="grid">
        <li v-for="dap in shelf.daps" :key="dap.id" class="tile" :class="{ 'is-picked': compareIds.includes(dap.id) }">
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
            <strong v-if="hasValue(dap.msrpUsd)">{{ formatCompactPrice(dap.msrpUsd) }}</strong><span v-else class="quiet">No price</span>
            <CompareButton :dap="dap" />
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
