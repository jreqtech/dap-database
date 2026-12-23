import type { Dap } from '../src/types/dap';
import { dapPath, siteUrl } from '../src/utils/slugs';

const publisher = { '@id': `${siteUrl}#publisher` };
const website = { '@id': `${siteUrl}#website` };
const definition = { '@id': `${siteUrl}#dap` };
const description = 'Searchable specs for portable digital audio players (DAPs), with source links, verification status, and side-by-side comparison.';

const siteNode = {
  '@type': 'WebSite',
  ...website,
  name: 'DAP Database',
  alternateName: ['DAP Database by JReq Tech', 'Digital Audio Player Database'],
  url: siteUrl,
  description,
  inLanguage: 'en',
  publisher,
  about: definition,
};
const publisherNode = {
  '@type': 'Organization',
  ...publisher,
  name: 'JReq Tech',
  alternateName: 'JReqTech',
  url: 'https://jreqtech.blogspot.com/',
  logo: `${siteUrl}favicon-192.png`,
  sameAs: ['https://github.com/jreqtech', 'https://www.youtube.com/@jreq_tech', 'https://www.facebook.com/jreqtech', 'https://www.tiktok.com/@jreq_tech'],
};

/** What search engines read about the site, built from the same data the app shows. */
export function structuredData(daps: Dap[]) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      siteNode,
      publisherNode,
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
      // Names and links only. Google reads Product data from pages about a single product, which are the player pages.
      {
        '@type': 'ItemList',
        name: 'Digital audio players',
        numberOfItems: daps.length,
        itemListElement: daps.map((dap, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: [dap.brand, dap.model, dap.variant].filter(Boolean).join(' '),
          url: `${siteUrl}${dapPath(dap)}`,
        })),
      },
    ],
  };
}

export interface PlayerPageData {
  dap: Dap;
  title: string;
  description: string;
  specs: Array<{ name: string; value: string }>;
}

/** The recorded list price. Only a discontinued player has a known availability: "Active" does not mean a shop has stock. */
function listPrice(dap: Dap) {
  if (typeof dap.msrpUsd !== 'number' || dap.msrpUsd <= 0) return null;
  return {
    '@type': 'Offer',
    price: dap.msrpUsd,
    priceCurrency: 'USD',
    ...(dap.status === 'Discontinued' ? { availability: 'https://schema.org/Discontinued' } : {}),
  };
}

/** What search engines read on one player's page. Google rejects a Product without an offer, review or rating, so a player with no price is a ProductModel. */
export function playerStructuredData({ dap, title, description: about, specs }: PlayerPageData) {
  const url = `${siteUrl}${dapPath(dap)}`;
  const name = [dap.brand, dap.model, dap.variant].filter(Boolean).join(' ');
  const photo = dap.images[0]?.filename;
  const product = { '@id': `${url}#player` };
  const offers = listPrice(dap);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      siteNode,
      publisherNode,
      {
        '@type': 'WebPage',
        '@id': url,
        url,
        name: title,
        description: about,
        inLanguage: 'en',
        isPartOf: website,
        publisher,
        mainEntity: product,
        ...(dap.lastUpdated ? { dateModified: dap.lastUpdated } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'DAP Database', item: siteUrl },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
      {
        '@type': offers ? 'Product' : 'ProductModel',
        ...product,
        name,
        description: about,
        brand: { '@type': 'Brand', name: dap.brand },
        category: 'Portable media player',
        url,
        ...(photo ? { image: `${siteUrl}assets/images/daps/${encodeURIComponent(photo)}` } : {}),
        ...(offers ? { offers } : {}),
        additionalProperty: specs.map((spec) => ({ '@type': 'PropertyValue', ...spec })),
      },
    ],
  };
}

/** Escapes "<" so no value can close the script tag early. */
export const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
export const structuredDataJson = (daps: Dap[]) => scriptJson(structuredData(daps));
