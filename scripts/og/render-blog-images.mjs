// Renders branded social images for blog articles:
//   public/images/blog/share/<slug>.png            1200x630  link preview (LinkedIn, Facebook, X)
//   public/images/blog/share/<slug>-instagram.png  1080x1350 Instagram post
// The article page uses the first one as its link preview automatically.
// Usage: node scripts/og/render-blog-images.mjs            (articles without images yet)
//        node scripts/og/render-blog-images.mjs --force    (all articles)
//        node scripts/og/render-blog-images.mjs <slug>     (one article, always re-rendered)
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
// Playwright isn't a project dependency; use whichever copy is installed (local or global).
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = fileURLToPath(new URL('../../', import.meta.url));
const blogDir = `${root}src/content/blog`;
const outDir = `${root}public/images/blog/share`;
const asset = (p) => pathToFileURL(`${root}${p}`).href;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Minimal front matter reader (title + tags) so the script needs no extra packages.
function readPost(file) {
  const fm = readFileSync(`${blogDir}/${file}`, 'utf8').split(/^---\s*$/m)[1] ?? '';
  const field = (k) => (fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1] ?? '').trim().replace(/^(['"])(.*)\1$/, '$2');
  const title = field('title');
  const description = field('description');
  const tags = [];
  const block = fm.match(/^tags:\s*\n((?:\s+-\s.*\n?)+)/m);
  if (block) for (const m of block[1].matchAll(/-\s*(.+)/g)) tags.push(m[1].trim().replace(/^(['"])(.*)\1$/, '$2'));
  const inline = fm.match(/^tags:\s*\[(.*)\]/m);
  if (inline) tags.push(...inline[1].split(',').map((t) => t.trim().replace(/^(['"])(.*)\1$/, '$2')).filter(Boolean));
  return { slug: file.replace(/\.md$/, ''), title, description, tags };
}

// Partner mark shown on the image, picked from the article's tags.
function partner(tags) {
  const t = tags.map((x) => x.toLowerCase());
  if (t.includes('ivanti')) return `<img class="partner badge" src="${asset('scripts/og/ivanti-premier-badge-cropped.png')}">`;
  if (t.includes('netdocuments')) return `<div class="partner pb"><img src="${asset('scripts/og/netdocuments-logo-navy.png')}"><span class="div"></span><span class="t">NetDocuments<b>Certified Partner</b></span></div>`;
  if (t.includes('teamdynamix')) return `<div class="partner pb"><img src="${asset('scripts/og/teamdynamix-logo-navy.png')}"><span class="div"></span><span class="t">TeamDynamix<b>Certified Partner</b></span></div>`;
  return '';
}

// Last word or two of the headline in the brand gradient.
function headline(title) {
  const words = esc(title).split(' ');
  const n = words.length > 6 ? 2 : 1;
  return `${words.slice(0, -n).join(' ')} <span>${words.slice(-n).join(' ')}</span>`;
}

const page = (post, w, h, tall) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700&display=swap" rel="stylesheet">
<style>
  html,body{margin:0}
  .card{width:${w}px;height:${h}px;position:relative;overflow:hidden;background:#03233c;font-family:Poppins,sans-serif;color:#fff;box-sizing:border-box;padding:${tall ? '96px 84px' : '64px 80px'};display:flex;flex-direction:column}
  .grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:radial-gradient(ellipse 80% 70% at 70% 20%,#000 20%,transparent 75%)}
  .glow{position:absolute;right:-200px;top:-240px;width:${tall ? 820 : 680}px;height:${tall ? 820 : 680}px;border-radius:50%;background:radial-gradient(circle,rgba(92,176,108,.38),rgba(3,35,60,0) 65%)}
  .waves{position:absolute;left:0;right:0;bottom:${tall ? -60 : -120}px;height:${tall ? 320 : 260}px;width:100%;opacity:.45}
  .top{position:relative;display:flex;align-items:center;justify-content:space-between}
  .logo{height:${tall ? 64 : 52}px}
  .label{font-size:${tall ? 22 : 18}px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#cfe9d8;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);border-radius:999px;padding:8px 20px}
  .eyebrow{position:relative;margin-top:${tall ? 150 : 52}px;font-size:${tall ? 26 : 21}px;font-weight:600;color:#7fd08c;letter-spacing:.02em}
  h1{position:relative;font-size:${tall ? 84 : 60}px;line-height:1.08;font-weight:700;margin:${tall ? 24 : 14}px 0 0;letter-spacing:-.025em;max-width:${tall ? 900 : 1000}px;padding-bottom:.08em}
  h1 span{background:linear-gradient(120deg,#7fd08c,#5cb06c 40%,#48b4c2);-webkit-background-clip:text;background-clip:text;color:transparent}
  .desc{position:relative;margin:36px 0 0;font-size:30px;line-height:1.5;font-weight:500;color:#c9d4e3;max-width:880px}
  .foot{position:relative;margin-top:auto;display:flex;align-items:flex-end;justify-content:space-between;gap:24px}
  .url{font-size:${tall ? 26 : 21}px;font-weight:500;color:#c9d4e3}
  .url b{color:#fff;font-weight:600}
  .partner{flex:none;filter:drop-shadow(0 14px 24px rgba(0,0,0,.45))}
  .badge{height:${tall ? 110 : 86}px;background:#fff;border-radius:10px;padding:6px 10px}
  .pb{background:#fff;border-radius:10px;display:flex;align-items:center;gap:14px;padding:16px 20px;color:#03233c}
  .pb img{width:${tall ? 170 : 140}px;max-height:34px;object-fit:contain;object-position:left center}
  .pb .div{width:2px;height:52px;background:#5cb06c}
  .pb .t{font-size:14px;line-height:1.35;font-weight:500;color:#24646c;white-space:nowrap}
  .pb .t b{display:block;font-size:17px;font-weight:600;color:#03233c}
</style></head><body><div class="card">
  <div class="grid"></div><div class="glow"></div>
  <img class="waves" src="${asset('public/images/brand/waves.svg')}">
  <div class="top"><img class="logo" src="${asset('public/images/shared/latest-solutions-full-white.png')}"><span class="label">Blog</span></div>
  ${post.tags.length ? `<div class="eyebrow">${esc(post.tags.slice(0, 2).join(' · '))}</div>` : ''}
  <h1>${headline(post.title)}</h1>
  ${tall && post.description ? `<p class="desc">${esc(post.description)}</p>` : ''}
  <div class="foot"><div class="url"><b>latestsolutions.io</b>/blog</div>${partner(post.tags)}</div>
</div></body></html>`;

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
const posts = readdirSync(blogDir).filter((f) => f.endsWith('.md')).map(readPost)
  .filter((p) => (only.length ? only.includes(p.slug) : force || !existsSync(`${outDir}/${p.slug}.png`)));

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
for (const post of posts) {
  for (const [w, h, suffix] of [[1200, 630, ''], [1080, 1350, '-instagram']]) {
    const tab = await browser.newPage({ viewport: { width: w, height: h } });
    // Loaded from a file so the local logo and badge images are allowed to load.
    const html = `${tmpdir()}/blog-share-${post.slug}${suffix}.html`;
    writeFileSync(html, page(post, w, h, h > w));
    await tab.goto(pathToFileURL(html).href, { waitUntil: 'networkidle' });
    rmSync(html);
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({ path: `${outDir}/${post.slug}${suffix}.png` });
    await tab.close();
  }
  console.log('wrote images for', post.slug);
}
await browser.close();
if (!posts.length) console.log('Nothing to render (use --force to re-render).');
