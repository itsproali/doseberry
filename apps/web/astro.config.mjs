// @ts-check
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

// Static site for doseberry.mdali.dev. Pages build to `<page>.html`, which Cloudflare Pages
// serves at `/<page>` (no trailing slash), matching the canonical URLs.
export default defineConfig({
  site: 'https://doseberry.mdali.dev',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [
    mdx(),
    sitemap({
      // The invite page only forwards links to the app, and /admin is private: nothing to index.
      filter: (page) =>
        !page.includes('/invite') && !page.includes('/404') && !page.includes('/admin'),
    }),
  ],
});
