import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { readFileSync } from 'node:fs';
import { remarkWikilinks } from './src/lib/remark-wikilinks';

// Site-level settings live in src/data/site.json so they can be edited without touching code.
// SITE_URL and BASE_PATH environment variables override them (used by the GitHub Pages workflow).
const site = JSON.parse(readFileSync(new URL('./src/data/site.json', import.meta.url), 'utf-8'));

const includePrivate = process.env.INCLUDE_PRIVATE === 'true';
const base: string = process.env.BASE_PATH ?? site.base ?? '/';

export default defineConfig({
  site: process.env.SITE_URL ?? site.url,
  base,
  trailingSlash: 'always',
  // A private (creator-only) build NEVER writes to ./dist, so it cannot be deployed by accident.
  outDir: includePrivate ? './dist-private' : './dist',
  build: { format: 'directory' },
  integrations: [mdx()],
  markdown: {
    remarkPlugins: [[remarkWikilinks, { base }]],
    shikiConfig: { theme: 'github-dark' },
  },
  devToolbar: { enabled: false },
});
