// Writes the LinkedIn, Facebook and Instagram posts for a published article, in the
// background, for the social posts panel of the article writer (/write).
// The page polls /api/writer/job; the finished job's text is JSON {linkedin, facebook, instagram}.
import Anthropic from '@anthropic-ai/sdk';
import type { Config } from '@netlify/functions';
import { currentEditor } from '../writer/auth.mts';
import { parse, readFile, validSlug } from '../writer/github.mts';
import { jobs, type Job } from '../writer/jobs.mts';
import { articleUrl, enabledNetworks, LABELS, SOCIAL_SYSTEM } from '../writer/social.mts';

const MODEL = process.env.WRITER_MODEL || 'claude-opus-5-6';

export default async (req: Request) => {
  const editor = currentEditor(req);
  if (!editor || req.method !== 'POST') return;
  let body: { jobId?: unknown; slug?: unknown; notes?: unknown } = {};
  try {
    body = await req.json();
  } catch {}
  const jobId = typeof body.jobId === 'string' && /^[a-z0-9-]{16,64}$/i.test(body.jobId) ? body.jobId : null;
  if (!jobId) return;
  const store = jobs();
  const job: Job = { email: editor.email, status: 'running', text: '', activity: 'Reading the article…', updated: Date.now() };
  const save = () => store.setJSON(jobId, { ...job, updated: Date.now() });
  const fail = async (message: string) => {
    job.status = 'error';
    job.error = message;
    await save();
  };
  await save();

  try {
    if (!validSlug(body.slug)) return fail('That article could not be found.');
    const file = await readFile(body.slug);
    if (!file) return fail('That article could not be found.');
    const { meta, body: article } = parse(file.text);
    if (meta.draft === true) return fail('This article is hidden. Publish it before writing its social posts.');
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 2000) : '';

    const networks = await enabledNetworks();
    const tag = (n: string) => (n === 'twitter' ? 'x' : n);
    const prompt = `Write posts for: ${networks.map((n) => `${LABELS[n]} (<${tag(n)}>)`).join(', ')}.

Article link: ${articleUrl(body.slug)}
Title: ${String(meta.title ?? '')}
Summary: ${String(meta.description ?? '')}
Tags: ${Array.isArray(meta.tags) ? meta.tags.join(', ') : ''}

<article>
${article}
</article>${notes ? `\n\nThe editor's notes for these posts: ${notes}` : ''}`;

    job.activity = 'Checking facts and writing the posts…';
    await save();
    const client = new Anthropic();
    const fallbacks = /^claude-(opus|sonnet|fable)-5/.test(MODEL);
    let messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }];
    let text = '';
    for (let round = 0; round < 5; round++) {
      const final = await client.beta.messages
        .stream({
          model: MODEL,
          max_tokens: 16000,
          thinking: { type: 'adaptive' },
          output_config: { effort: 'medium' },
          ...(fallbacks ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
          system: SOCIAL_SYSTEM,
          tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 } as unknown as Anthropic.Beta.BetaToolUnion],
          messages,
        })
        .finalMessage();
      text += final.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
      if (final.stop_reason === 'pause_turn') {
        messages = [...messages, { role: 'assistant', content: final.content as Anthropic.Beta.BetaContentBlockParam[] }];
        continue;
      }
      if (final.stop_reason === 'refusal') throw new Error('refusal');
      break;
    }
    const posts: Record<string, string> = {};
    for (const n of networks) {
      const m = text.match(new RegExp(`<${tag(n)}>([\\s\\S]*?)</${tag(n)}>`));
      posts[n] = m ? m[1].trim() : '';
    }
    if (!networks.every((n) => posts[n])) throw new Error('missing posts');
    job.text = JSON.stringify(posts);
    job.status = 'done';
    job.activity = '';
    await save();
  } catch (error) {
    console.error('Social posts failed:', error);
    await fail('Something went wrong writing the posts. Please try again.');
  }
};

export const config: Config = {
  path: '/api/writer/social/draft',
  background: true,
};
