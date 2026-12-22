// Shared helpers for the blog pages and the RSS feed.
import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

// Published articles, newest first. Drafts are left out on the live site
// but shown on Netlify deploy previews so they can be reviewed there.
export async function getPosts() {
  const showDrafts = !!process.env.CONTEXT && process.env.CONTEXT !== 'production';
  const all = await getCollection('blog', (p) => showDrafts || !p.data.draft);
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export const formatPostDate = (p: Post) =>
  p.data.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// The address the site is actually served from (the Netlify site until the domain moves),
// so links in the RSS feed and on social media open the new site.
export const liveHost = (fallback: URL | undefined) => {
  const env = process.env;
  return (env.CONTEXT === 'production' ? env.URL : env.DEPLOY_PRIME_URL) ?? env.URL ?? fallback?.href ?? 'https://www.latestsolutions.io';
};
