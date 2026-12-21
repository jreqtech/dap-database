import type { BuyLink } from '../types/dap';
import config from '../data/affiliates.json';

/**
 * Affiliate programs. Store links stay plain in daps.csv; the tracking code is added here,
 * when the data is generated, so changing a code means editing src/data/affiliates.json only.
 */
export interface AffiliateProgram {
  store: string;
  network?: string;
  hosts: string[];
  params: Record<string, string>;
}

export const affiliatePrograms: AffiliateProgram[] = config.programs;

function hostMatches(hostname: string, host: string): boolean {
  const name = hostname.toLowerCase();
  return name === host || name.endsWith(`.${host}`);
}

export function affiliateProgramFor(url: string, programs: AffiliateProgram[] = affiliatePrograms): AffiliateProgram | null {
  try {
    const { hostname } = new URL(url);
    return programs.find((program) => program.hosts.some((host) => hostMatches(hostname, host))) ?? null;
  } catch {
    return null;
  }
}

/** Adds the store's affiliate code to a link, replacing any code already on it. Links to other stores are returned unchanged. */
export function withAffiliate(link: BuyLink, programs: AffiliateProgram[] = affiliatePrograms): BuyLink {
  const program = affiliateProgramFor(link.url, programs);
  if (!program) return { label: link.label, url: link.url };
  const url = new URL(link.url);
  for (const [key, value] of Object.entries(program.params)) url.searchParams.set(key, value);
  return { label: link.label, url: url.toString(), affiliate: true };
}

/** Regular shop links first and prominent, affiliate links after them. */
export function splitShopLinks(officialStoreUrl: string, buyLinks: BuyLink[]): { regular: BuyLink[]; affiliate: BuyLink[] } {
  const all = [...(officialStoreUrl ? [{ label: 'Official store', url: officialStoreUrl }] : []), ...buyLinks];
  return { regular: all.filter((link) => !link.affiliate), affiliate: all.filter((link) => link.affiliate) };
}

export const shopRel = (link: BuyLink) => (link.affiliate ? 'sponsored noopener noreferrer' : 'noopener noreferrer nofollow');
