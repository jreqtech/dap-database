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
  /** Wording a program requires on pages that carry its links (Amazon Associates requires its own sentence). */
  disclosure?: string;
}

// JSON imports type each program's params separately, so rebuild them as plain string maps.
export const affiliatePrograms: AffiliateProgram[] = config.programs.map((program) => ({
  ...program,
  params: Object.fromEntries(Object.entries(program.params).filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
}));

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

/** The link without its affiliate code. */
export function withoutAffiliate(link: BuyLink, programs: AffiliateProgram[] = affiliatePrograms): BuyLink {
  const program = affiliateProgramFor(link.url, programs);
  if (!program) return { label: link.label, url: link.url };
  const url = new URL(link.url);
  for (const key of Object.keys(program.params)) url.searchParams.delete(key);
  return { label: link.label, url: url.toString() };
}

/**
 * Regular shop links first and prominent, affiliate links after them. A shop with an affiliate
 * program appears in both: a plain link among the regular shops, and the coded link on the affiliate line,
 * so readers can choose whether to support the site.
 */
export function splitShopLinks(officialStoreUrl: string, buyLinks: BuyLink[], programs: AffiliateProgram[] = affiliatePrograms): { regular: BuyLink[]; affiliate: BuyLink[] } {
  const all = [...(officialStoreUrl ? [{ label: 'Official store', url: officialStoreUrl }] : []), ...buyLinks];
  return {
    regular: all.map((link) => (link.affiliate ? withoutAffiliate(link, programs) : link)),
    affiliate: all.filter((link) => link.affiliate),
  };
}

/** Required disclosure sentences for the programs among these links. */
export function requiredDisclosures(links: BuyLink[], programs: AffiliateProgram[] = affiliatePrograms): string[] {
  return [...new Set(links.map((link) => affiliateProgramFor(link.url, programs)?.disclosure).filter((text): text is string => Boolean(text)))];
}

export const shopRel = (link: BuyLink) => (link.affiliate ? 'sponsored noopener noreferrer' : 'noopener noreferrer nofollow');
