<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ArrowLeft, Check, ExternalLink, X } from 'lucide-vue-next';
import { hasValue } from '@app/utils/formatters';
import { getStatusBadgeMeta } from '@app/utils/dapDisplay';
import { dapDisplayName } from '@app/utils/dapSpecs';
import { dapDetailHash } from '@app/utils/slugs';
import { playerGroups } from '../specs';
import { price } from '../money';
import { chips, dapBySlug, daps, visible } from '../store';
import CompareButton from './CompareButton.vue';
import Ports from './Ports.vue';
import PriceText from './PriceText.vue';
import ScaleDrawing from './ScaleDrawing.vue';
import ProductPhoto from './ProductPhoto.vue';
import SourceNote from './SourceNote.vue';
import SpecList from './SpecList.vue';

const props = defineProps<{ slug: string }>();
const rel = 'noopener noreferrer nofollow';
const dap = computed(() => dapBySlug.get(props.slug) ?? null);

// Browse within the current results. A direct link to a filtered-out player browses everything.
const inResults = computed(() => visible.value.some((item) => item.id === dap.value?.id));
const list = computed(() => (inResults.value ? visible.value : daps));
const index = computed(() => list.value.findIndex((item) => item.id === dap.value?.id));
const neighbours = computed(() => {
  const start = Math.max(0, Math.min(index.value - 3, list.value.length - 7));
  return list.value.slice(start, start + 7);
});

const hasExtras = computed(() => {
  const item = dap.value;
  return Boolean(item && (item.playerFeatures.length || item.reviewLinks.length || item.officialStoreUrl || item.buyLinks.length || item.buyNotes.trim()));
});
// Links that change the address would be read as routes, so these scroll instead.
function jump(id: string) {
  const target = document.getElementById(id);
  target?.scrollIntoView({ block: 'start' });
  target?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
}

const title = ref<HTMLElement | null>(null);
watch(() => props.slug, () => nextTick(() => {
  window.scrollTo(0, 0);
  title.value?.focus({ preventScroll: true });
}), { immediate: true });

function keys(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if ((event.target as Element).closest('input, select, textarea, [role="region"]')) return;
  const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  const next = step && index.value >= 0 ? list.value[index.value + step] : null;
  if (next) window.location.hash = dapDetailHash(next);
  if (event.key === 'Escape') window.location.hash = '#/';
}
onMounted(() => window.addEventListener('keydown', keys));
onBeforeUnmount(() => window.removeEventListener('keydown', keys));
</script>

<template>
  <main v-if="dap" class="player">
    <div class="player__stage">
      <a class="back" href="#/"><ArrowLeft :size="17" aria-hidden="true" />{{ chips.length ? `Back to ${visible.length} matching ${visible.length === 1 ? 'player' : 'players'}` : 'All players' }}</a>
      <div class="player__photo"><ProductPhoto :key="dap.id" :dap="dap" eager /></div>
      <div class="player__intro">
        <h1 ref="title" tabindex="-1"><span>{{ dap.brand }}</span> {{ dap.model }}<small v-if="dap.variant">{{ dap.variant }}</small></h1>
        <p class="player__price">
          <strong v-if="hasValue(dap.msrpUsd)"><PriceText :msrp="dap.msrpUsd" /></strong>
          <span>{{ !hasValue(dap.msrpUsd) ? 'No listed price' : price(dap.msrpUsd).approximate ? `from ${price(dap.msrpUsd).usd} list price (MSRP)` : 'list price (MSRP)' }}</span>
        </p>
        <div class="player__ports"><h2>Headphone outputs</h2><Ports :dap="dap" named /></div>
        <dl class="player__facts">
          <div><dt>Released</dt><dd>{{ hasValue(dap.releaseYear) ? dap.releaseYear : 'Not listed' }}</dd></div>
          <div><dt>Availability</dt><dd :title="getStatusBadgeMeta(dap.status).title">{{ getStatusBadgeMeta(dap.status).label }}</dd></div>
        </dl>
        <div class="player__actions">
          <CompareButton :dap="dap" />
          <a v-if="dap.sourceUrl" class="button" :href="dap.sourceUrl" target="_blank" :rel="rel">Spec source<ExternalLink :size="15" aria-hidden="true" /></a>
        </div>
      </div>
    </div>

    <div class="player__body">
      <div class="player__jump" role="group" aria-label="Jump to">
        <button v-for="group in playerGroups" :key="group.key" type="button" @click="jump(`specs-${group.key}`)">{{ group.key === 'connections' ? 'Connections' : group.label }}</button>
        <button type="button" @click="jump('source')">Source</button>
      </div>
      <div class="player__specs">
        <SpecList v-for="group in playerGroups" :key="group.key" :group="group" :dap="dap" />
      </div>
      <p class="key">“Not listed” means nothing is recorded. “?” means the record is unknown or contradicts itself. “No” and “None” mean it is recorded as absent.</p>

      <div class="player__more">
        <section class="player__size"><h2>Size next to a bank card</h2><ScaleDrawing :daps="[dap]" /></section>
        <section id="source" class="player__source"><h2 tabindex="-1">Where these specs come from</h2><SourceNote :dap="dap" /></section>
        <div v-if="hasExtras" class="player__extras">
          <section v-if="dap.playerFeatures.length">
            <h2>Playback features</h2>
            <ul class="features">
              <li v-for="feature in dap.playerFeatures" :key="feature.label" :class="{ quiet: !feature.supported }">
                <Check v-if="feature.supported" :size="16" aria-hidden="true" /><X v-else :size="16" aria-hidden="true" />
                {{ feature.label }}<span class="sr-only">: {{ feature.supported ? 'supported' : 'not supported' }}</span>
              </li>
            </ul>
          </section>
          <section v-if="dap.reviewLinks.length">
            <h2>Reviews</h2>
            <ul class="links">
              <li v-for="link in dap.reviewLinks" :key="link.url"><a :href="link.url" target="_blank" :rel="rel">{{ link.label }}<ExternalLink :size="14" aria-hidden="true" /></a></li>
            </ul>
          </section>
          <section v-if="dap.officialStoreUrl || dap.buyLinks.length || dap.buyNotes.trim()">
            <h2>Where to buy</h2>
            <ul class="links">
              <li v-if="dap.officialStoreUrl"><a :href="dap.officialStoreUrl" target="_blank" :rel="rel">Official store<ExternalLink :size="14" aria-hidden="true" /></a></li>
              <li v-for="link in dap.buyLinks" :key="link.url"><a :href="link.url" target="_blank" :rel="rel">{{ link.label }}<ExternalLink :size="14" aria-hidden="true" /></a></li>
            </ul>
            <p v-if="dap.buyNotes" class="quiet">{{ dap.buyNotes }}</p>
          </section>
        </div>
      </div>
    </div>

    <nav class="neighbours" aria-label="Nearby players">
      <h2>{{ inResults && chips.length ? 'Nearby in your results' : 'More players' }}</h2>
      <ul>
        <li v-for="item in neighbours" :key="item.id">
          <a :href="dapDetailHash(item)" :aria-current="item.id === dap.id ? 'page' : undefined">
            <span class="neighbours__photo"><ProductPhoto :dap="item" decorative /></span>
            <span class="neighbours__name">{{ dapDisplayName(item) }}</span>
          </a>
        </li>
      </ul>
      <p class="quiet neighbours__keys">Use the left and right arrow keys to step through players.</p>
    </nav>
  </main>
  <main v-else class="empty">
    <h1 ref="title" tabindex="-1">This player isn’t in the database</h1>
    <p>The address may be mistyped, or the entry was renamed.</p>
    <a class="button button--main" href="#/">Browse all players</a>
  </main>
</template>
