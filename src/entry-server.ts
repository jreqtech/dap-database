import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { dapSlug } from '@app/utils/slugs';
import App from './App.vue';
import { playerDescription, playerTitle, previewFacts, recordedSpecs } from './pageMeta';
import { photoBox } from './scale';
import { daps, route } from './store';

/** Used by scripts/player-pages.ts after the site is built. Pages are rendered one at a time, because they share the route. */
export async function renderPlayers() {
  const pages = [];
  for (const dap of daps) {
    route.value = { name: 'player', slug: dapSlug(dap) };
    const html = (await renderToString(createSSRApp(App))).replace(/<!--[[\]]?-->/g, '');
    pages.push({ dap, html, title: playerTitle(dap), description: playerDescription(dap), specs: recordedSpecs(dap), facts: previewFacts(dap), photo: photoBox(dap) });
  }
  return pages;
}
