<script setup lang="ts">
import { computed } from 'vue';
import { CircleAlert, CircleCheck, ExternalLink, FileText } from 'lucide-vue-next';
import type { Dap } from '@app/types/dap';
import { siteName, sourceInfo } from '../specs';
import { daysSinceChecked, STALE_AFTER_DAYS } from '../utils/lastVerified';

/** Where a player's specs came from, in plain words, with the original status, link and notes kept as recorded. */
const props = defineProps<{ dap: Dap }>();
const info = computed(() => sourceInfo(props.dap));
const url = computed(() => props.dap.officialUrl || props.dap.sourceUrl);
const notes = computed(() => props.dap.notes.split(' | ').map((note) => note.trim()).filter(Boolean));
const changed = computed(() => {
  const date = new Date(props.dap.lastUpdated);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
});
/** A calendar day in UTC, so it reads the same in every time zone. */
const checked = computed(() => {
  if (!props.dap.lastVerified || !props.dap.lastVerifiedSource) return '';
  return new Date(`${props.dap.lastVerified}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
});
const checkIsOld = computed(() => (daysSinceChecked(props.dap.lastVerified) ?? 0) > STALE_AFTER_DAYS);
</script>

<template>
  <div class="source" :class="`source--${info.level}`">
    <p class="source__title">
      <CircleCheck v-if="info.level === 'official'" :size="18" aria-hidden="true" /><CircleAlert v-else-if="info.level === 'partial'" :size="18" aria-hidden="true" /><FileText v-else :size="18" aria-hidden="true" />{{ info.title }}
    </p>
    <p>{{ info.detail }}</p>
    <p v-if="url"><a :href="url" target="_blank" rel="noopener noreferrer nofollow">Source: {{ siteName(url) }}<ExternalLink :size="14" aria-hidden="true" /></a></p>
    <p v-if="checked">Last checked {{ checked }} against <a :href="dap.lastVerifiedSource" target="_blank" rel="noopener noreferrer nofollow">{{ siteName(dap.lastVerifiedSource) }}<ExternalLink :size="14" aria-hidden="true" /></a><template v-if="checkIsOld">. That was over a year ago, so some specs may have changed.</template></p>
    <p class="source__record">Status on record: {{ dap.verificationStatus || 'none' }}<template v-if="changed">. Entry last changed {{ changed }}.</template></p>
    <details v-if="notes.length">
      <summary>Research notes</summary>
      <p v-for="(note, index) in notes" :key="index">{{ note }}</p>
    </details>
  </div>
</template>
