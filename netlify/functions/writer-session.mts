// Sign in, check who is signed in, and sign out of the article writer (/write).
import type { Config } from '@netlify/functions';
import { checkPassword, clearCookie, currentEditor, json, sessionCookie, writerReady } from '../writer/auth.mts';
import { socialReady } from '../writer/social.mts';

export default async (req: Request) => {
  if (req.method === 'GET') {
    const editor = currentEditor(req);
    return json({ ready: writerReady(), social: socialReady(), editor: editor ? { email: editor.email, name: editor.name } : null });
  }
  if (req.method === 'DELETE') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  if (!writerReady()) return json({ error: 'The writer is not set up on this site yet.' }, 503);
  let body: { email?: unknown; password?: unknown } = {};
  try {
    body = await req.json();
  } catch {}
  const editor =
    typeof body.email === 'string' && typeof body.password === 'string' ? checkPassword(body.email, body.password) : null;
  if (!editor) return json({ error: 'That email and password don’t match.' }, 401);
  return json({ editor: { email: editor.email, name: editor.name } }, 200, { 'Set-Cookie': sessionCookie(editor) });
};

export const config: Config = {
  path: '/api/writer/session',
  // Slows down anyone guessing passwords.
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
