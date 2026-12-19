/** Prefix a site-relative path with the configured base path (needed for GitHub Pages project sites). */
const BASE = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '');

export function url(path: string): string {
  if (!path) return BASE + '/';
  if (/^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith('mailto:') || path.startsWith('#')) return path;
  return BASE + (path.startsWith('/') ? path : `/${path}`);
}

/** Absolute URL using the configured `site`; falls back to a relative URL when no site is configured. */
export function absoluteUrl(path: string, site?: URL | string): string {
  const origin = site ? String(site).replace(/\/$/, '') : '';
  return origin ? origin.replace(new RegExp(`${BASE}$`), '') + url(path) : url(path);
}
