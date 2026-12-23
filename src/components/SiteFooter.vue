<script setup lang="ts">
import { Headphones } from 'lucide-vue-next';
import { siBlogger, siFacebook, siGithub, siReddit, siTiktok, siYoutube } from 'simple-icons';
import logo from '@app/assets/images/jreq-tech-logo.png';

const repo = 'https://github.com/jreqtech/dap-database';
const links = [
  ['Suggest a missing player', `${repo}/issues/new?template=missing-dap.yml`], ['Report a correction', `${repo}/issues/new?template=correction.yml`],
  ['Request a feature', `${repo}/issues/new`], ['Roadmap', `${repo}/blob/main/ROADMAP.md`], ['GitHub', repo],
];
const social = [
  ['GitHub', repo, siGithub.path], ['Blog', 'https://jreqtech.blogspot.com/', siBlogger.path], ['Facebook', 'https://www.facebook.com/jreqtech', siFacebook.path],
  ['Head-Fi reviews', 'https://www.head-fi.org/showcase/authors/jreqtech.584807/reviews', ''], ['Reddit', 'https://www.reddit.com/user/jreqtech/submitted/', siReddit.path],
  ['YouTube', 'https://www.youtube.com/@jreq_tech', siYoutube.path], ['TikTok', 'https://www.tiktok.com/@jreq_tech', siTiktok.path],
];
</script>

<template>
  <footer class="site-footer">
    <div>
      <p class="site-footer__name">DAP Database by JReq Tech</p>
      <p>Specs are best-effort and source-backed where possible. Values may vary by region, firmware, revision, gain setting, output mode, or measurement method.</p>
      <p>This is an AI-assisted project. AI tools help research and cross-check specs and help write the site's code. JReq Tech reviews every change before it goes live, but mistakes can still slip through, so please report anything wrong with a source link.</p>
      <p>Prices are based on USD MSRP where available. Currency conversions are approximate and do not reflect actual retail prices, taxes, or regional availability.</p>
      <p>Only shop links marked as affiliate links earn JReq Tech a commission, at no extra cost to you. All other shop links are plain. As an Amazon Associate I earn from qualifying purchases.</p>
      <nav aria-label="Project links"><a v-for="[label, url] in links" :key="label" :href="url" target="_blank" rel="noopener noreferrer">{{ label }}</a></nav>
    </div>
    <div class="site-footer__maker">
      <img :src="logo" alt="JReq Tech" loading="lazy" />
      <nav aria-label="JReq Tech social links">
        <a v-for="[label, url, path] in social" :key="label" :href="url" target="_blank" rel="noopener noreferrer" :aria-label="label" :title="label">
          <svg v-if="path" viewBox="0 0 24 24" aria-hidden="true"><path :d="path" /></svg><Headphones v-else :size="19" aria-hidden="true" />
        </a>
      </nav>
    </div>
  </footer>
</template>
