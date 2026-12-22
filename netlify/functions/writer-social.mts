// Social posts panel of the article writer (/write).
// GET  ?slug=...  whether posting is set up, whether the branded images are live, and whether
//                 the article's posts were already sent.
// POST {slug, linkedin, facebook, instagram}  sends the approved posts through Metricool.
import type { Config } from '@netlify/functions';
import { currentEditor, json, unauthorized } from '../writer/auth.mts';
import { parse, readFile, validSlug } from '../writer/github.mts';
import {
  enabledNetworks, imageReady, LABELS, LIMITS, sendToMetricool, sentStore, shareImages, socialReady, type Network, type SentRecord,
} from '../writer/social.mts';

export default async (req: Request) => {
  const editor = currentEditor(req);
  if (!editor) return unauthorized();
  if (!socialReady()) return json({ enabled: false });

  if (req.method === 'GET') {
    const slug = new URL(req.url).searchParams.get('slug');
    if (!validSlug(slug)) return json({ error: 'Bad request' }, 400);
    const images = shareImages(slug);
    const [share, instagram, sent, networks] = await Promise.all([
      imageReady(images.share),
      imageReady(images.instagram),
      sentStore().get(slug, { type: 'json' }) as Promise<SentRecord | null>,
      enabledNetworks(),
    ]);
    return json({ enabled: true, networks, images, ready: { share, instagram }, sent });
  }
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (req.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'Forbidden' }, 403);

  let input: Record<string, unknown> = {};
  try {
    input = await req.json();
  } catch {}
  const slug = input.slug;
  if (!validSlug(slug)) return json({ error: 'Bad request' }, 400);

  const posts: Partial<Record<Network, string>> = {};
  for (const n of await enabledNetworks()) {
    const text = typeof input[n] === 'string' ? (input[n] as string).trim() : '';
    // X counts every link as 23 characters.
    const length = n === 'twitter' ? text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length : text.length;
    if (length > LIMITS[n]) return json({ error: `The ${LABELS[n]} post is too long (${length} of ${LIMITS[n]} characters).` }, 400);
    if (text) posts[n] = text;
  }
  const networks = Object.keys(posts) as Network[];
  if (!networks.length) return json({ error: 'There are no posts to send.' }, 400);

  const file = await readFile(slug);
  if (!file) return json({ error: 'That article could not be found.' }, 404);
  const { meta } = parse(file.text);
  if (meta.draft === true) return json({ error: 'This article is hidden. Publish it before posting about it.' }, 400);

  const store = sentStore();
  const already = (await store.get(slug, { type: 'json' })) as SentRecord | null;
  if (already) return json({ error: 'The posts for this article were already sent.', sent: already }, 409);

  const images = shareImages(slug);
  const [share, instagram] = await Promise.all([imageReady(images.share), imageReady(images.instagram)]);
  if (((posts.facebook || posts.twitter) && !share) || (posts.instagram && !instagram)) {
    return json({ error: 'The branded images for this article are still being made. Try again in a few minutes.' }, 409);
  }

  const alt = `Latest Solutions blog: ${String(meta.title ?? '')}`.slice(0, 200);
  const when = new Date(Date.now() + 3 * 60_000);
  const media: Record<Network, string[]> = { linkedin: [], facebook: [images.share], instagram: [images.instagram], twitter: [images.share] };
  const done: Network[] = [];
  const failed: Network[] = [];
  for (const n of networks) {
    try {
      await sendToMetricool(n, posts[n]!, media[n], alt, when);
      done.push(n);
    } catch (error) {
      console.error(error);
      failed.push(n);
    }
  }
  if (done.length) await store.setJSON(slug, { at: new Date().toISOString(), by: editor.name, networks: done } satisfies SentRecord);
  if (failed.length) {
    return json({ error: `Metricool didn't accept the ${failed.map((n) => LABELS[n]).join(' and ')} post. ${done.length ? `The ${done.map((n) => LABELS[n]).join(' and ')} post went through. ` : ''}Please tell FalloW.`, sent: done }, 502);
  }
  return json({ sent: done, at: when.toISOString() });
};

export const config: Config = { path: '/api/writer/social' };
