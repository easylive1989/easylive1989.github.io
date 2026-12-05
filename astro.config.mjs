import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { lastmodOf } from './src/lib/lastmod.mjs';

export default defineConfig({
  site: 'https://paul-learning.dev',
  // 所有文章 moved to the site's root; /archive/ is kept as a page that sends old links and bookmarks there (and stays out of the sitemap)
  redirects: { '/archive': '/' },
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/archive/'),
      // each page's <lastmod>: when its article last changed, or for a list the newest change among its articles (SiteHead)
      serialize: (item) => {
        const lastmod = lastmodOf(item.url);
        return lastmod ? { ...item, lastmod } : item;
      },
    }),
  ],
  output: 'static',
  build: {
    inlineStylesheets: 'always',
  },
});
