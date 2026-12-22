// Lists, publishes and deletes blog articles for the article writer (/write).
// Each change is a commit to the site's GitHub repository, which Netlify then
// builds and deploys (about two minutes).
//
// Needs BLOG_GITHUB_TOKEN in Netlify: a fine-grained GitHub token with access to
// only the Fallow123/latest repository and "Contents: Read and write" permission.
import type { Config } from '@netlify/functions';
import { currentEditor, json, unauthorized, type Editor } from '../writer/auth.mts';

const REPO = process.env.BLOG_REPO || 'Fallow123/latest';
const BRANCH = process.env.BLOG_BRANCH || 'main';
const DIR = 'src/content/blog';
const API = process.env.BLOG_GITHUB_API || 'https://api.github.com'; // overridable for local testing

async function github(path: string, init: RequestInit = {}) {
  return fetch(`${API}/repos/${REPO}/contents/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.BLOG_GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'latest-solutions-writer',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
}

type FileInfo = { name: string; path: string; sha: string; type: string };

async function readFile(slug: string): Promise<{ text: string; sha: string } | null> {
  const res = await github(`${DIR}/${slug}.md?ref=${BRANCH}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub read failed: ${res.status}`);
  const data = (await res.json()) as { content: string; sha: string };
  return { text: Buffer.from(data.content, 'base64').toString('utf8'), sha: data.sha };
}

// Reads the simple front matter this site uses (strings, a date, a list of tags, draft).
function parse(text: string) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const meta: Record<string, string | string[] | boolean> = {};
  if (!m) return { meta, body: text };
  let listKey = '';
  for (const line of m[1].split(/\r?\n/)) {
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) {
      (meta[listKey] as string[]).push(unquote(item[1]));
      continue;
    }
    const kv = line.match(/^([A-Za-z]+):\s*(.*)$/);
    if (!kv) continue;
    const [, k, v] = kv;
    if (v === '') {
      meta[k] = [];
      listKey = k;
    } else {
      listKey = '';
      meta[k] = v === 'true' ? true : v === 'false' ? false : v.startsWith('[') ? v.slice(1, -1).split(',').map((t) => unquote(t.trim())).filter(Boolean) : unquote(v);
    }
  }
  return { meta, body: m[2].replace(/^\s+/, '') };
}

function unquote(v: string) {
  v = v.trim();
  if (v.startsWith('"')) {
    try {
      return JSON.parse(v);
    } catch {}
  }
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}

const q = (s: string) => JSON.stringify(s); // a double-quoted string is valid YAML

const slugify = (title: string) =>
  title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/g, '') || 'article';

const validSlug = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,99}$/.test(s);

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function list() {
  const res = await github(`${DIR}?ref=${BRANCH}`);
  if (!res.ok) throw new Error(`GitHub list failed: ${res.status}`);
  const files = ((await res.json()) as FileInfo[]).filter((f) => f.type === 'file' && f.name.endsWith('.md')).slice(0, 100);
  const posts = await Promise.all(
    files.map(async (f) => {
      const slug = f.name.replace(/\.md$/, '');
      const file = await readFile(slug);
      const { meta } = parse(file?.text ?? '');
      return { slug, title: String(meta.title ?? slug), date: String(meta.date ?? ''), draft: meta.draft === true };
    })
  );
  return posts.sort((a, b) => b.date.localeCompare(a.date));
}

// Local /images/... and /files/... paths used in the article (Markdown images and links, HTML src/href).
function localPaths(body: string): string[] {
  const found = new Set<string>();
  for (const m of body.matchAll(/\]\(\s*<?(\/(?:images|files)\/[^\s)>#?]+)/g)) found.add(m[1]);
  for (const m of body.matchAll(/(?:src|href)\s*=\s*["']?(\/(?:images|files)\/[^\s"'>#?]+)/gi)) found.add(m[1]);
  return [...found];
}

async function missingFiles(body: string, cover: string): Promise<string[]> {
  const paths = localPaths(body);
  if (cover) paths.push(cover);
  const unique = [...new Set(paths)].slice(0, 30);
  const missing: string[] = [];
  await Promise.all(
    unique.map(async (p) => {
      let file: string;
      try {
        file = decodeURI(p);
      } catch {
        missing.push(p);
        return;
      }
      if (file.includes('..')) return void missing.push(p);
      const res = await github(`public${file.split('/').map(encodeURIComponent).join('/')}?ref=${BRANCH}`, { method: 'GET' });
      if (res.status === 404) missing.push(p);
      else if (!res.ok) throw new Error(`GitHub read failed: ${res.status}`);
    }),
  );
  return missing.sort();
}

async function publish(editor: Editor, input: Record<string, unknown>) {
  const title = str(input.title, 150);
  const description = str(input.description, 400);
  const body = str(input.body, 100_000)
    // Articles are Markdown. Scripts, frames, forms and inline event handlers are never allowed.
    .replace(/<\s*(script|iframe|object|embed|style|svg|math|form)\b[\s\S]*?(<\s*\/\s*\1\s*>|$)/gi, '')
    .replace(/<\s*(script|iframe|object|embed|style|svg|math|form|link|meta|base)\b[^>]*>/gi, '')
    .replace(/(<[^>]*?)\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '$1')
    .replace(/(<[^>]*?(?:href|src)\s*=\s*["']?)\s*javascript:/gi, '$1#')
    .replace(/\]\(\s*javascript:/gi, '](#');
  if (!title || !description || body.length < 50) {
    return json({ error: 'The article needs a title, a summary and some text before it can be published.' }, 400);
  }
  const tags = (Array.isArray(input.tags) ? input.tags : [])
    .map((t) => str(t, 40))
    .filter(Boolean)
    .slice(0, 8);
  const draft = input.draft === true;

  // Updating an existing article keeps its address and date.
  let slug = validSlug(input.slug) ? input.slug : '';
  let existing = slug ? await readFile(slug) : null;
  if (slug && !existing) return json({ error: 'That article no longer exists. Publish it as a new article instead.' }, 409);
  if (!slug) {
    const base = slugify(title);
    slug = base;
    for (let n = 2; await readFile(slug); n++) slug = `${base}-${n}`;
  }
  const old = existing ? parse(existing.text).meta : {};
  const today = new Date().toISOString().slice(0, 10);
  const date = typeof old.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(old.date) ? old.date.slice(0, 10) : today;
  const author = str(input.author, 80) || (typeof old.author === 'string' ? old.author : 'Latest Solutions');

  const lines = ['---', `title: ${q(title)}`, `description: ${q(description)}`, `date: ${date}`, `author: ${q(author)}`];
  // Cover picture: from the writer if it sent one (an empty value removes it), otherwise the existing one.
  const coverOk = (v: unknown): v is string => typeof v === 'string' && /^\/images\/[\w./-]+$/.test(v) && !v.includes('..');
  const image = 'image' in input ? (coverOk(input.image) ? input.image : '') : typeof old.image === 'string' ? old.image : '';
  const imageAlt = 'imageAlt' in input ? str(input.imageAlt, 200) : typeof old.imageAlt === 'string' ? old.imageAlt : '';
  // Every picture or file on this site that the article points to must really exist,
  // so a made-up path can never reach readers as a broken picture.
  const missing = await missingFiles(body, image);
  if (missing.length) {
    return json({
      error: `These pictures or files don't exist yet, so the article wasn't published: ${missing.join(', ')}. Add them with "Add picture" or "Add PDF" under "Edit by hand", or remove them from the text.`,
    }, 400);
  }
  if (image) lines.push(`image: ${q(image)}`);
  if (image && imageAlt) lines.push(`imageAlt: ${q(imageAlt)}`);
  if (tags.length) lines.push('tags:', ...tags.map((t) => `  - ${q(t)}`));
  lines.push(`draft: ${draft}`, '---', '', body, '');
  const markdown = lines.join('\n');

  const verb = existing ? 'Update' : draft ? 'Add draft' : 'Publish';
  const res = await github(`${DIR}/${slug}.md`, {
    method: 'PUT',
    body: JSON.stringify({
      message: `Blog: ${verb.toLowerCase()} "${title}" (by ${editor.name} via the writer)`,
      content: Buffer.from(markdown, 'utf8').toString('base64'),
      branch: BRANCH,
      ...(existing ? { sha: existing.sha } : {}),
    }),
  });
  if (res.status === 409 || res.status === 422) {
    return json({ error: 'Someone changed this article at the same time. Reload it and try again.' }, 409);
  }
  if (!res.ok) throw new Error(`GitHub write failed: ${res.status} ${await res.text()}`);
  return json({ slug, url: `/blog/${slug}`, draft });
}

async function remove(editor: Editor, slug: unknown) {
  if (!validSlug(slug)) return json({ error: 'Bad request' }, 400);
  const file = await readFile(slug);
  if (!file) return json({ ok: true });
  const title = String(parse(file.text).meta.title ?? slug);
  const res = await github(`${DIR}/${slug}.md`, {
    method: 'DELETE',
    body: JSON.stringify({ message: `Blog: delete "${title}" (by ${editor.name} via the writer)`, sha: file.sha, branch: BRANCH }),
  });
  if (!res.ok) throw new Error(`GitHub delete failed: ${res.status} ${await res.text()}`);
  return json({ ok: true });
}

export default async (req: Request) => {
  const editor = currentEditor(req);
  if (!editor) return unauthorized();
  const url = new URL(req.url);
  try {
    if (req.method === 'GET') {
      const slug = url.searchParams.get('slug');
      if (!slug) return json({ posts: await list() });
      if (!validSlug(slug)) return json({ error: 'Bad request' }, 400);
      const file = await readFile(slug);
      if (!file) return json({ error: 'Not found' }, 404);
      const { meta, body } = parse(file.text);
      return json({ slug, meta, body });
    }
    if (req.method === 'POST') return await publish(editor, await req.json());
    if (req.method === 'DELETE') return await remove(editor, url.searchParams.get('slug'));
    return json({ error: 'Method not allowed' }, 405);
  } catch (error) {
    console.error('Writer posts request failed:', error);
    return json({ error: 'Couldn’t reach GitHub to save the article. Please try again in a minute.' }, 502);
  }
};

export const config: Config = { path: '/api/writer/posts' };
