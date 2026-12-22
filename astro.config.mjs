// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://latestsolutions.io',
  // Keep the same URLs as the current site (e.g. /ivanti-asset-manager)
  trailingSlash: 'never',
  // 'file' builds /ivanti as ivanti.html, which Netlify serves at /ivanti directly.
  // ('directory' made Netlify 301 every page to /ivanti/, which disagreed with the canonical links.)
  build: { format: process.env.BUILD_FORMAT === 'directory' ? 'directory' : 'file' },
});
