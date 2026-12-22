// Runs one turn of the article-writer chat (/write) in the background, so long
// articles with web research aren't cut off by the normal function time limit.
// Progress is saved to Netlify Blobs as it streams; the page polls /api/writer/job.
//
// Needs ANTHROPIC_API_KEY (already set for the site chatbot).
// Optional: WRITER_MODEL to use a different Claude model (default claude-opus-5-6).
import Anthropic from '@anthropic-ai/sdk';
import type { Config } from '@netlify/functions';
import { currentEditor } from '../writer/auth.mts';
import { jobs, type Job } from '../writer/jobs.mts';
import { SITE_CONTENT, WRITER_SYSTEM } from '../writer/prompt.mts';

const MODEL = process.env.WRITER_MODEL || 'claude-opus-5-6';
const MAX_MESSAGES = 60;
const MAX_USER_CHARS = 40_000;
const MAX_ASSISTANT_CHARS = 60_000;

type Turn = { role: 'user' | 'assistant'; content: string };

function cleanHistory(messages: unknown): Turn[] | null {
  if (!Array.isArray(messages) || messages.length > MAX_MESSAGES) return null;
  const turns: Turn[] = [];
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string' || !m.content.trim()) return null;
    if (m.content.length > (m.role === 'user' ? MAX_USER_CHARS : MAX_ASSISTANT_CHARS)) return null;
    turns.push({ role: m.role, content: m.content });
  }
  if (!turns.length || turns[0].role !== 'user' || turns[turns.length - 1].role !== 'user') return null;
  return turns;
}

export default async (req: Request) => {
  const editor = currentEditor(req);
  if (!editor || req.method !== 'POST') return;

  let body: { jobId?: unknown; messages?: unknown } = {};
  try {
    body = await req.json();
  } catch {}
  const jobId = typeof body.jobId === 'string' && /^[a-z0-9-]{16,64}$/i.test(body.jobId) ? body.jobId : null;
  if (!jobId) return;
  const store = jobs();
  const job: Job = { email: editor.email, status: 'running', text: '', activity: 'Thinking…', updated: Date.now() };
  const save = () => store.setJSON(jobId, { ...job, updated: Date.now() });

  const history = cleanHistory(body.messages);
  if (!history) {
    job.status = 'error';
    job.error = 'That conversation is too long or not valid. Start a new chat.';
    await save();
    return;
  }
  await save();

  // Save streamed text at most about once a second.
  let lastSave = 0;
  let pending: Promise<unknown> | null = null;
  const flush = (force = false) => {
    if (!force && (pending || Date.now() - lastSave < 900)) return;
    lastSave = Date.now();
    pending = save().finally(() => (pending = null));
  };

  const client = new Anthropic();
  // Server-side refusal fallbacks exist for the Opus, Sonnet and Fable models only.
  const fallbacks = /^claude-(opus|sonnet|fable)-5/.test(MODEL);
  let messages: Anthropic.Beta.BetaMessageParam[] = history;

  try {
    // A turn with web searches can pause; continue it a few times.
    for (let round = 0; round < 5; round++) {
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 32000,
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium' },
        ...(fallbacks ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
        // The instructions and site content are the same on every request, so they are cached.
        system: [
          { type: 'text', text: WRITER_SYSTEM },
          { type: 'text', text: SITE_CONTENT, cache_control: { type: 'ephemeral', ttl: '1h' } },
        ],
        tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 6 } as unknown as Anthropic.Beta.BetaToolUnion],
        messages,
      });
      stream.on('streamEvent', (event) => {
        if (event.type === 'content_block_start') {
          const type = event.content_block.type;
          if (type === 'server_tool_use') job.activity = 'Searching the web…';
          else if (type === 'thinking') job.activity = 'Thinking…';
          else if (type === 'text') {
            job.activity = 'Writing…';
            // Keep separate text blocks (e.g. before and after a web search) as separate paragraphs.
            if (job.text && !job.text.endsWith('\n')) job.text += '\n\n';
          }
          flush();
        }
      });
      stream.on('text', (text) => {
        job.text += text;
        flush();
      });
      const final = await stream.finalMessage();
      if (final.stop_reason === 'pause_turn') {
        messages = [...messages, { role: 'assistant', content: final.content as Anthropic.Beta.BetaContentBlockParam[] }];
        continue;
      }
      if (final.stop_reason === 'refusal' && !job.text.trim()) {
        throw new Error('Claude declined this request. Try rephrasing it.');
      }
      if (final.stop_reason === 'max_tokens') job.text += '\n\n(The reply was cut off because it got too long. Ask Claude to continue or shorten it.)';
      break;
    }
    job.status = 'done';
    job.activity = '';
  } catch (error) {
    console.error('Writer request failed:', error);
    job.status = 'error';
    job.error = error instanceof Error && error.message.startsWith('Claude declined') ? error.message : 'Something went wrong talking to Claude. Please try again.';
  }
  if (pending) await pending;
  await save();
};

export const config: Config = {
  path: '/api/writer/run',
  background: true,
};
