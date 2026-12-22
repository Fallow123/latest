// Social posts for blog articles, written in the article writer (/write) and sent
// through Metricool when the editor presses Approve.
//
// Needs, in Netlify (Production only):
//   METRICOOL_TOKEN    the API token from Metricool > Account Settings > API (Advanced plan)
//   METRICOOL_USER_ID  the user ID shown on that same page
// Optional: METRICOOL_BLOG_ID (default 9166099, the "Latest Solutions" brand),
//           METRICOOL_API (default https://app.metricool.com/api, overridable for testing).
// Without the token and user ID, the social posts panel stays hidden.
import { getStore } from '@netlify/blobs';

export const SITE = (process.env.URL || 'https://latestsolutions.io').replace(/\/$/, '');
export const TIMEZONE = 'America/Cancun';
const METRICOOL_API = (process.env.METRICOOL_API || 'https://app.metricool.com/api').replace(/\/$/, '');
const BLOG_ID = process.env.METRICOOL_BLOG_ID || '9166099';

export const socialReady = () => Boolean(process.env.METRICOOL_TOKEN && process.env.METRICOOL_USER_ID);

// Which articles already had their posts sent, so they can't go out twice.
export type SentRecord = { at: string; by: string; networks: string[] };
export const sentStore = () => getStore({ name: 'writer-social', consistency: 'strong' });

export const shareImages = (slug: string) => ({
  share: `${SITE}/images/blog/share/${slug}.png`,
  instagram: `${SITE}/images/blog/share/${slug}-instagram.png`,
});

export const articleUrl = (slug: string) => `${SITE}/blog/${slug}`;

export async function imageReady(url: string) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    return res.ok && (res.headers.get('content-type') ?? '').startsWith('image/');
  } catch {
    return false;
  }
}

export const LIMITS = { linkedin: 3000, facebook: 5000, instagram: 2200, twitter: 280 } as const;
export type Network = keyof typeof LIMITS;
export const NETWORKS: Network[] = ['linkedin', 'facebook', 'instagram', 'twitter'];
export const LABELS: Record<Network, string> = { linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', twitter: 'X' };

// Which networks to write for. LinkedIn, Facebook and Instagram are always on; X is added
// once an X account is connected to the brand in Metricool. METRICOOL_NETWORKS
// (e.g. "linkedin,facebook,instagram,twitter") overrides the automatic check.
let cachedNetworks: { at: number; list: Network[] } | null = null;
export async function enabledNetworks(): Promise<Network[]> {
  const base: Network[] = ['linkedin', 'facebook', 'instagram'];
  const override = process.env.METRICOOL_NETWORKS;
  if (override) {
    const list = override.split(',').map((n) => n.trim().toLowerCase().replace(/^x$/, 'twitter')) as Network[];
    return NETWORKS.filter((n) => list.includes(n));
  }
  if (cachedNetworks && Date.now() - cachedNetworks.at < 10 * 60_000) return cachedNetworks.list;
  let list = base;
  try {
    const qs = new URLSearchParams({ userId: process.env.METRICOOL_USER_ID ?? '' });
    const res = await fetch(`${METRICOOL_API}/admin/simpleProfiles?${qs}`, { headers: { 'X-Mc-Auth': process.env.METRICOOL_TOKEN ?? '' } });
    if (res.ok) {
      const data = (await res.json()) as unknown;
      const profiles = (Array.isArray(data) ? data : ((data as { data?: unknown[] })?.data ?? [])) as Record<string, unknown>[];
      const brand = profiles.find((p) => String(p.id ?? p.blogId) === BLOG_ID);
      if (brand && brand.twitter) list = [...base, 'twitter'];
    }
  } catch (error) {
    console.error('Could not check Metricool networks:', error);
  }
  cachedNetworks = { at: Date.now(), list };
  return list;
}

// Local date and time in the brand's time zone, as Metricool expects ("2026-12-22T17:15:00").
export function localDateTime(date: Date, timeZone = TIMEZONE) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(date).map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

// Schedules one post on one network in Metricool. Posts are timed a couple of minutes
// ahead because Metricool doesn't accept a time in the past.
export async function sendToMetricool(network: Network, text: string, media: string[], alt: string, when: Date) {
  const post: Record<string, unknown> = {
    text,
    providers: [{ network }],
    publicationDate: { dateTime: localDateTime(when), timezone: TIMEZONE },
    autoPublish: true,
    draft: false,
    shortener: false,
    firstCommentText: '',
    media,
    mediaAltText: media.map(() => alt),
    saveExternalMediaFiles: media.length > 0,
  };
  if (network === 'linkedin') post.linkedinData = { previewIncluded: true, type: 'post' };
  if (network === 'facebook') post.facebookData = { type: 'POST' };
  if (network === 'instagram') post.instagramData = { type: 'POST', isAiGenerated: false };
  if (network === 'twitter') post.twitterData = { tags: [] };

  const qs = new URLSearchParams({ blogId: BLOG_ID, userId: process.env.METRICOOL_USER_ID ?? '' });
  const res = await fetch(`${METRICOOL_API}/v2/scheduler/posts?${qs}`, {
    method: 'POST',
    headers: { 'X-Mc-Auth': process.env.METRICOOL_TOKEN ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify(post),
  });
  if (!res.ok) throw new Error(`Metricool ${network} ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export const SOCIAL_SYSTEM = `You write the social media posts that announce a new Latest Solutions blog article. Latest Solutions is an IT consultancy that implements and supports Ivanti, NetDocuments and TeamDynamix. You get the published article; write one post each for the company's LinkedIn page, Facebook page and Instagram account.

House rules:
- Latest Solutions is an Ivanti Premier Partner (never "Elite"), a NetDocuments Certified Partner and a TeamDynamix Certified Partner. Never mention Intercom.
- Use only facts, figures, dates and product claims that the article itself makes. Before you use one, check it against the source the article links to for it (use web search), and leave out anything you can't confirm. Never add new facts.
- Plain-spoken and professional. No hype, no emoji, no em dashes, no exclamation marks.
- LinkedIn: three short paragraphs (a hook, what the problem is, what the article covers), then the article link on its own line, then 4 to 6 hashtags on the last line.
- Facebook: two or three short sentences, then "Read it here:" and the article link, then 2 or 3 hashtags.
- Instagram: a short first line that works on its own, two short paragraphs, then "Read it on our blog, link in bio." (never a URL), then 5 to 7 hashtags.
- X (only when asked for): one or two short sentences, the article link, and 1 or 2 hashtags. It must fit in 280 characters, counting the link as 23.
- Each post must read naturally on its own network; don't copy the same text across them.

Reply with exactly the tags you are asked for and nothing else, for example:
<linkedin>the LinkedIn post</linkedin>
<facebook>the Facebook post</facebook>
<instagram>the Instagram caption</instagram>
<x>the X post</x>`;
