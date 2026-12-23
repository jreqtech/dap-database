/* Players have real addresses (/dap/<slug>/) so they can be crawled. Compare and the Data Sheet only exist in the app, so they stay after the "#". */
export type Route = { name: 'players' } | { name: 'player'; slug: string } | { name: 'compare' } | { name: 'sheet' };
export interface Address { pathname: string; hash: string }

function player(part: string): Route {
  let slug = part.replace(/[?#].*$/, '').replace(/\/(index\.html)?$/, '');
  try { slug = decodeURIComponent(slug); } catch { /* A malformed address shows the not-found page. */ }
  return { name: 'player', slug };
}

export function parseRoute({ pathname, hash }: Address, base: string): Route {
  if (hash.startsWith('#/dap/')) return player(hash.slice(6)); // Links shared before players had their own pages.
  if (hash.startsWith('#/compare')) return { name: 'compare' };
  if (hash === '#/sheet') return { name: 'sheet' };
  if (hash !== '#/' && pathname.startsWith(`${base}dap/`)) return player(pathname.slice(base.length + 4));
  return { name: 'players' };
}

/** The one address each page should show, whatever address it was opened with. */
export function routePath(route: Route, { hash }: Address, base: string): string {
  if (route.name === 'player') return `${base}dap/${encodeURIComponent(route.slug)}/`;
  return route.name === 'players' ? base : `${base}${hash}`;
}

/** Links the app can open without loading a new page. In-page anchors and files are left to the browser. */
export function isAppAddress({ pathname, hash }: Address, base: string): boolean {
  if (hash && !hash.startsWith('#/')) return false;
  return pathname === base || pathname.startsWith(`${base}dap/`) && /\/[^/.]*$/.test(pathname);
}
