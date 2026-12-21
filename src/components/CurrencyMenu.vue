<script setup lang="ts">
import { currency, shownCurrency } from '../money';
import CurrencyPicker from './CurrencyPicker.vue';
import HeaderMenu from './HeaderMenu.vue';

const label = () => (currency.value === shownCurrency.value ? `Currency: ${currency.value}` : `Currency: USD, because ${currency.value} rates are unavailable`);
</script>

<template>
  <HeaderMenu class="currency-menu" :label="label()">
    <template #button>{{ shownCurrency }}</template>
    <template #default="{ close }"><CurrencyPicker @done="close" /></template>
  </HeaderMenu>
</template>
