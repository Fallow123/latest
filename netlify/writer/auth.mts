// Sign-in for the article writer at /write.
//
// Who may sign in is set in Netlify (Site configuration > Environment variables):
//   BLOG_EDITORS  one editor per line (or separated by commas): email:password:Display Name
//                 e.g. jcarver@latestsolutions.io:a-long-password:Jared Carver
//                 The display name is optional; it is used in commit messages.
// Changing BLOG_EDITORS or BLOG_GITHUB_TOKEN signs everyone out.
import { createHmac, timingSafeEqual } from 'node:crypto';

export type Editor = { email: string; password: string; name: string };

const COOKIE = 'ls_writer';
const SESSION_DAYS = 14;

export function editors(): Editor[] {
  return (process.env.BLOG_EDITORS ?? '')
    .split(/[\n,]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [email, password = '', ...rest] = line.split(':');
      const name = rest.join(':').trim() || email.split('@')[0];
      return { email: email.trim().toLowerCase(), password: password.trim(), name };
    })
    .filter((e) => e.email.includes('@') && e.password.length >= 8);
}

// Everything the writer needs to be set up. Deploy previews get none of these
// (they are scoped to Production), so nobody can publish from a preview.
export const writerReady = () =>
  editors().length > 0 && !!process.env.BLOG_GITHUB_TOKEN && !!process.env.ANTHROPIC_API_KEY;

const key = () =>
  createHmac('sha256', 'latest-solutions-writer')
    .update(`${process.env.BLOG_EDITORS ?? ''}\n${process.env.BLOG_GITHUB_TOKEN ?? ''}`)
    .digest();

const sign = (payload: string) => createHmac('sha256', key()).update(payload).digest('base64url');

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function checkPassword(email: string, password: string): Editor | null {
  const wanted = email.trim().toLowerCase();
  let found: Editor | null = null;
  for (const e of editors()) {
    // Compare every entry so timing doesn't reveal which emails exist.
    if (same(e.email, wanted) && same(e.password, password)) found = e;
  }
  return found;
}

export function sessionCookie(editor: Editor) {
  const expires = Date.now() + SESSION_DAYS * 86400_000;
  const payload = `${Buffer.from(editor.email).toString('base64url')}.${expires}`;
  return `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

// The signed-in editor, or null. Also rejects cross-site requests.
export function currentEditor(req: Request): Editor | null {
  if (!writerReady()) return null;
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return null;
  const raw = (req.headers.get('cookie') ?? '')
    .split(/;\s*/)
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  if (!raw) return null;
  const [email64, expires, sig] = raw.split('.');
  if (!email64 || !expires || !sig || !same(sig, sign(`${email64}.${expires}`))) return null;
  if (Number(expires) < Date.now()) return null;
  const email = Buffer.from(email64, 'base64url').toString();
  return editors().find((e) => e.email === email) ?? null;
}

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });

export const unauthorized = () => json({ error: 'Please sign in again.' }, 401);
