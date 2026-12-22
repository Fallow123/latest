// Reads and writes the blog's files in the site's GitHub repository for the article writer.
// Needs BLOG_GITHUB_TOKEN: a fine-grained token for Fallow123/latest with "Contents: Read and write".
export const REPO = process.env.BLOG_REPO || 'Fallow123/latest';
export const BRANCH = process.env.BLOG_BRANCH || 'main';
export const DIR = 'src/content/blog';
const API = process.env.BLOG_GITHUB_API || 'https://api.github.com'; // overridable for local testing

export async function github(path: string, init: RequestInit = {}) {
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

export type FileInfo = { name: string; path: string; sha: string; type: string };

export async function readFile(slug: string): Promise<{ text: string; sha: string } | null> {
  const res = await github(`${DIR}/${slug}.md?ref=${BRANCH}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub read failed: ${res.status}`);
  const data = (await res.json()) as { content: string; sha: string };
  return { text: Buffer.from(data.content, 'base64').toString('utf8'), sha: data.sha };
}

// Reads the simple front matter this site uses (strings, a date, a list of tags, draft).
export function parse(text: string) {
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

export const validSlug = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,99}$/.test(s);
