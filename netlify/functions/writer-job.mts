// Returns the progress of an article-writer reply (see writer-run.mts).
import type { Config } from '@netlify/functions';
import { currentEditor, json, unauthorized } from '../writer/auth.mts';
import { jobs, type Job } from '../writer/jobs.mts';

export default async (req: Request) => {
  const editor = currentEditor(req);
  if (!editor) return unauthorized();
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!/^[a-z0-9-]{16,64}$/i.test(id)) return json({ error: 'Bad request' }, 400);
  const job = (await jobs().get(id, { type: 'json' })) as Job | null;
  if (!job) return json({ status: 'waiting' });
  if (job.email !== editor.email) return json({ error: 'Not found' }, 404);
  // A background run that stopped updating for 3 minutes has failed.
  if (job.status === 'running' && Date.now() - job.updated > 180_000) {
    return json({ status: 'error', text: job.text, error: 'Claude stopped responding. Please try again.' });
  }
  if (job.status !== 'running') await jobs().delete(id).catch(() => {});
  return json({ status: job.status, text: job.text, activity: job.activity, error: job.error });
};

export const config: Config = { path: '/api/writer/job' };
