// The blog's RSS feed at /blog/rss.xml. Metricool reads it to share new articles on social media.
import type { APIRoute } from 'astro';
import { getPosts, liveHost } from '../../blog';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const mime = (path: string) => {
  const ext = path.split('.').pop()?.toLowerCase();
  return ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
};

export const GET: APIRoute = async ({ site }) => {
  const host = liveHost(site);
  const posts = (await getPosts()).filter((p) => !p.data.draft);
  const items = posts
    .map((p) => {
      const url = new URL(`/blog/${p.id}`, host).href;
      const image = p.data.image && new URL(p.data.image, host).href;
      return [
        '    <item>',
        `      <title>${esc(p.data.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="false">latestsolutions-blog-${esc(p.id)}</guid>`,
        `      <pubDate>${p.data.date.toUTCString()}</pubDate>`,
        `      <description>${esc(p.data.description)}</description>`,
        `      <dc:creator>${esc(p.data.author)}</dc:creator>`,
        ...p.data.tags.map((t) => `      <category>${esc(t)}</category>`),
        ...(image ? [`      <enclosure url="${esc(image)}" length="0" type="${mime(image)}" />`, `      <media:content url="${esc(image)}" medium="image" />`] : []),
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Latest Solutions Blog</title>
    <link>${new URL('/blog', host).href}</link>
    <atom:link href="${new URL('/blog/rss.xml', host).href}" rel="self" type="application/rss+xml" />
    <description>Practical articles on Ivanti, NetDocuments, TeamDynamix and running IT well, from the Latest Solutions team.</description>
    <language>en-us</language>
${items}
  </channel>
</rss>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
