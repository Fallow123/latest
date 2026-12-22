// Uploads a picture or PDF from the article writer (/write) to the site's repository.
// Pictures go to public/images/blog/uploads, PDFs to public/files/blog.
// The commit says [skip ci], so Netlify doesn't rebuild for the file alone;
// it goes live with the next published article (or any later deploy).
import type { Config } from '@netlify/functions';
import { randomBytes } from 'node:crypto';
import { currentEditor, json, unauthorized } from '../writer/auth.mts';

const REPO = process.env.BLOG_REPO || 'Fallow123/latest';
const BRANCH = process.env.BLOG_BRANCH || 'main';
const API = process.env.BLOG_GITHUB_API || 'https://api.github.com';
const MAX_BYTES = 4 * 1024 * 1024;

const TYPES: Record<string, { ext: string; dir: string; url: string }> = {
  'image/jpeg': { ext: 'jpg', dir: 'public/images/blog/uploads', url: '/images/blog/uploads' },
  'image/png': { ext: 'png', dir: 'public/images/blog/uploads', url: '/images/blog/uploads' },
  'image/webp': { ext: 'webp', dir: 'public/images/blog/uploads', url: '/images/blog/uploads' },
  'image/gif': { ext: 'gif', dir: 'public/images/blog/uploads', url: '/images/blog/uploads' },
  'application/pdf': { ext: 'pdf', dir: 'public/files/blog', url: '/files/blog' },
};

// Checks the file really is what it says, from its first bytes.
function looksLike(type: string, b: Buffer) {
  const starts = (...sig: number[]) => sig.every((v, i) => b[i] === v);
  switch (type) {
    case 'image/jpeg': return starts(0xff, 0xd8, 0xff);
    case 'image/png': return starts(0x89, 0x50, 0x4e, 0x47);
    case 'image/gif': return starts(0x47, 0x49, 0x46, 0x38);
    case 'image/webp': return starts(0x52, 0x49, 0x46, 0x46) && b.toString('ascii', 8, 12) === 'WEBP';
    case 'application/pdf': return starts(0x25, 0x50, 0x44, 0x46);
  }
  return false;
}

const baseName = (name: string) =>
  name
    .replace(/\.[^.]*$/, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'file';

export default async (req: Request) => {
  const editor = currentEditor(req);
  if (!editor) return unauthorized();
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: { name?: unknown; type?: unknown; data?: unknown } = {};
  try {
    body = await req.json();
  } catch {}
  const kind = typeof body.type === 'string' ? TYPES[body.type] : undefined;
  if (!kind || typeof body.data !== 'string' || typeof body.name !== 'string') {
    return json({ error: 'Only JPG, PNG, WebP or GIF pictures and PDF files can be added.' }, 400);
  }
  const bytes = Buffer.from(body.data, 'base64');
  if (bytes.length > MAX_BYTES) return json({ error: 'That file is too big. The limit is 4 MB.' }, 413);
  if (!looksLike(body.type as string, bytes)) return json({ error: 'That file doesn’t look like a valid picture or PDF.' }, 400);

  const file = `${baseName(body.name)}-${randomBytes(3).toString('hex')}.${kind.ext}`;
  try {
    const res = await fetch(`${API}/repos/${REPO}/contents/${kind.dir}/${file}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${process.env.BLOG_GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'latest-solutions-writer',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: `Blog: add ${file} (by ${editor.name} via the writer) [skip ci]`,
        content: bytes.toString('base64'),
        branch: BRANCH,
      }),
    });
    if (!res.ok) throw new Error(`GitHub upload failed: ${res.status} ${await res.text()}`);
  } catch (error) {
    console.error('Writer upload failed:', error);
    return json({ error: 'Couldn’t save the file. Please try again in a minute.' }, 502);
  }
  return json({ url: `${kind.url}/${file}` });
};

export const config: Config = { path: '/api/writer/upload' };
