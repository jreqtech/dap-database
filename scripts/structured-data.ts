import type { Dap } from '../src/types/dap';
import { dapDetailHash } from '../src/utils/slugs';

const siteUrl = 'https://jreqtech.github.io/dap-database/';
const publisher = { '@id': `${siteUrl}#publisher` };
const website = { '@id': `${siteUrl}#website` };
const definition = { '@id': `${siteUrl}#dap` };
const description = 'Searchable specs for portable digital audio players (DAPs), with source links, verification status, and side-by-side comparison.';

/** What search engines read about the site, built from the same data the app shows. */
export function structuredData(daps: Dap[]) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        ...website,
        name: 'DAP Database',
        alternateName: ['DAP Database by JReq Tech', 'Digital Audio Player Database'],
        url: siteUrl,
        description,
        inLanguage: 'en',
        publisher,
        about: definition,
      },
      {
        '@type': 'Organization',
        ...publisher,
        name: 'JReq Tech',
        alternateName: 'JReqTech',
        url: 'https://jreqtech.blogspot.com/',
        logo: `${siteUrl}favicon-192.png`,
        sameAs: ['https://github.com/jreqtech', 'https://www.youtube.com/@jreq_tech', 'https://www.facebook.com/jreqtech', 'https://www.tiktok.com/@jreq_tech'],
      },
      {
        '@type': 'DefinedTerm',
        ...definition,
        name: 'Digital audio player',
        alternateName: ['DAP', 'Hi-res music player', 'Portable media player'],
        description: 'A digital audio player (DAP) is a dedicated portable music player that stores or streams music and drives headphones or in-ear monitors (IEMs) with its own DAC and amplifier.',
      },
      {
        '@type': 'WebApplication',
        name: 'DAP Database',
        url: siteUrl,
        applicationCategory: 'ReferenceApplication',
        operatingSystem: 'Any',
        description,
        isPartOf: website,
        creator: publisher,
      },
      {
        '@type': 'Dataset',
        name: 'DAP Database',
        url: siteUrl,
        description: 'Source-backed digital audio player specifications, including brand, model, status, DAC, OS, battery, connectivity, balanced output, and verification quality.',
        about: definition,
        creator: publisher,
        license: 'https://creativecommons.org/licenses/by-nc/4.0/',
      },
      {
        '@type': 'ItemList',
        name: 'Digital audio players',
        numberOfItems: daps.length,
        itemListElement: daps.map((dap, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'Product',
            name: [dap.brand, dap.model, dap.variant].filter(Boolean).join(' '),
            brand: { '@type': 'Brand', name: dap.brand },
            category: 'Portable media player',
            url: `${siteUrl}${dapDetailHash(dap)}`,
          },
        })),
      },
    ],
  };
}

/** Escapes "<" so no value can close the script tag early. */
export function structuredDataJson(daps: Dap[]): string {
  return JSON.stringify(structuredData(daps)).replace(/</g, '\\u003c');
}
