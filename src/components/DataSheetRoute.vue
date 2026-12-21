<script setup lang="ts">
import { computed, ref } from 'vue';
import csv from '@app/data/daps.csv?raw';
import DapDetailsModal from './DapDetailsModal.vue';
import SpreadsheetView from './SpreadsheetView.vue';
import type { Dap } from '@app/types/dap';
import { daps } from '../store';
import '../audit.css';

const auditDap = ref<Dap | null>(null);

function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && (char === ',' || char === '\n' || char === '\r')) {
      rows[rows.length - 1].push(cell);
      cell = '';
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      if (char !== ',') rows.push([]);
    } else {
      cell += char;
    }
  }
  rows[rows.length - 1].push(cell);
  return rows;
}

const csvRows = parseCsv(csv.trimEnd());
const rawFields = computed(() => {
  const cells = csvRows[daps.findIndex((dap) => dap.id === auditDap.value?.id) + 1] ?? [];
  return csvRows[0].map((label, index) => ({ label, value: cells[index] ?? '' }));
});
</script>

<template>
  <div class="audit">
    <SpreadsheetView :csv="csv" :daps="daps" @open-dap="auditDap = $event" />
    <DapDetailsModal :dap="auditDap" sheet-mode :raw-fields="rawFields" @close="auditDap = null" />
  </div>
</template>
