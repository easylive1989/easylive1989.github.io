// When each page last changed, for <lastmod> in the sitemap. The pages are drawn in the same process that writes the
// sitemap afterwards (astro build), but from a bundle of their own, so the two meet on globalThis, not in a shared module:
// SiteHead records a page's date as it is drawn, and the sitemap integration's serialize (astro.config.mjs) reads it back.
const KEY = Symbol.for('paul-learning.dev/lastmod');

/** @returns {Map<string, string>} full URL → ISO date */
function dates() {
  return (globalThis[KEY] ??= new Map());
}

/** @param {string} url the page's canonical URL  @param {string | undefined} iso */
export function recordLastmod(url, iso) {
  if (!iso || Number.isNaN(Date.parse(iso))) return;
  dates().set(url, new Date(iso).toISOString());
}

/** @param {string} url */
export function lastmodOf(url) {
  return dates().get(url);
}
