// Static blog generator — no dependencies. Run from the site root:  node scripts/build-blog.mjs
//
// content/posts/<slug>.html   front matter (title, description, date, tags) + HTML body
//   → blog/index.html, blog/<slug>/index.html, rss.xml, sitemap.xml, and the "## Blog" list in llms.txt
// Per-post share images live at blog/<slug>/og.png (see scripts/og.mjs); falls back to /og.png.

import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://nemr.app';
const NAME = 'Elias Nemr';
const TODAY = new Date().toISOString().slice(0, 10);

const THEMES = { // first tag → accent colours (mirrors the home page worlds)
  AI: ['#7a6cff', '#3de6ff'], Blockchain: ['#ffb020', '#ff5a1f'], SEO: ['#38d9ff', '#ffd34d'],
  Finance: ['#2be3a0', '#ff4d6d'], 'E-Commerce': ['#ff7a9c', '#ffd0a6'], Energy: ['#ff8a00', '#ffe94d'],
  'Indie Games': ['#c6ff3d', '#ff3df0'], Engineering: ['#7c8cff', '#ff6ad5'],
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const rfc822 = (d) => new Date(d + 'T09:00:00Z').toUTCString();

// ── load posts ───────────────────────────────────────────────────────────────
const home = await readFile(path.join(ROOT, 'index.html'), 'utf8');
const ICON = home.match(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g).join('\n  ');

const dir = path.join(ROOT, 'content/posts');
const posts = [];
for (const f of (await readdir(dir)).filter((f) => f.endsWith('.html'))) {
  const src = await readFile(path.join(dir, f), 'utf8');
  const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${f}: missing front matter`);
  const meta = Object.fromEntries(m[1].split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  for (const k of ['title', 'description', 'date', 'tags']) if (!meta[k]) throw new Error(`${f}: missing ${k}`);
  if (meta.description.length > 165) console.warn(`! ${f}: description is ${meta.description.length} chars (aim for ≤160)`);
  const toc = [];
  const body = m[2].trim().replace(/<h2>([\s\S]*?)<\/h2>/g, (_, t) => {
    const id = slugify(strip(t)); toc.push({ id, text: strip(t) });
    return `<h2 id="${id}"><a class="anchor" href="#${id}">${t}</a></h2>`;
  });
  const words = strip(body.replace(/<(script|style)[\s\S]*?<\/\1>/g, '')).split(/\s+/).length; // scripts and styles aren't prose
  posts.push({
    slug: f.replace(/\.html$/, ''), ...meta, tags: meta.tags.split(',').map((t) => t.trim()),
    body, toc, words, minutes: Math.max(1, Math.round(words / 210)),
  });
}
posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
for (const p of posts) {
  p.url = `${SITE}/blog/${p.slug}/`;
  p.image = existsSync(path.join(ROOT, 'blog', p.slug, 'og.png')) ? `${p.url}og.png` : `${SITE}/og.png`;
}

// ── shared pieces ────────────────────────────────────────────────────────────
const PERSON = { '@type': 'Person', '@id': `${SITE}/#person`, name: NAME, url: `${SITE}/` };
const ld = (o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 2)}\n</script>`;
const theme = (tag) => THEMES[tag] || THEMES.Engineering;

const header = `<header class="top">
    <a class="brand" href="/" aria-label="nemr.app — home">nemr<span>.app</span></a>
    <nav class="toplinks" aria-label="Main">
      <a href="/blog/">Blog</a>
      <a class="hello" href="/#hello">Say hello <i aria-hidden="true">→</i></a>
    </nav>
  </header>`;

const footer = `<footer class="sitefoot">
    <p>© ${new Date().getFullYear()} ${NAME} · <a href="/">nemr.app</a> · <a href="/blog/">Blog</a> · <a href="/rss.xml">RSS</a> · <a href="https://github.com/eliasnemr" rel="me noopener">GitHub</a> · <a href="https://linkedin.com/in/eliasnemr" rel="me noopener">LinkedIn</a> · <a href="https://t.me/eliasnem" rel="me noopener">Telegram</a> · <a href="https://www.threads.com/@eliasnem" rel="me noopener">Threads</a> · <a href="mailto:hello@nemr.app">hello@nemr.app</a></p>
  </footer>`;

function page({ title, description, canonical, type = 'website', image, accent, extraHead = '', body }) {
  const [a, b] = accent;
  return `<!doctype html>
<html lang="en" style="--accent:${a};--accent2:${b}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="${NAME}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
  <meta name="theme-color" content="#07070b">
  <meta name="color-scheme" content="dark">
  <link rel="canonical" href="${canonical}">
  <link rel="alternate" type="application/rss+xml" title="${NAME} — Blog" href="/rss.xml">
  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="nemr.app">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${canonical}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${image}">
${extraHead}
  ${ICON}
  <link rel="stylesheet" href="/style.css">
  <link rel="stylesheet" href="/blog.css">
  <script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}</script>
  <script defer src="/_vercel/insights/script.js"></script>
</head>
<body class="blog">
  ${header}
${body}
  ${footer}
</body>
</html>
`;
}

// ── post pages ───────────────────────────────────────────────────────────────
function related(p) {
  const score = (q) => q.tags.filter((t) => p.tags.includes(t)).length;
  return posts.filter((q) => q !== p).sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date)).slice(0, 3);
}
const card = (p) => `<li><a class="card" href="/blog/${p.slug}/">
        <span class="tags">${p.tags.map((t) => `<em>${esc(t)}</em>`).join('')}</span>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.description)}</p>
        <span class="meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read</span>
      </a></li>`;

for (const p of posts) {
  const rel = related(p);
  const toc = p.toc.length >= 3
    ? `<nav class="toc" aria-label="On this page"><p>On this page</p><ol>${p.toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ol></nav>` : '';
  const jsonld = ld({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting', '@id': `${p.url}#post`, headline: p.title, description: p.description,
        datePublished: p.date, dateModified: p.date, inLanguage: 'en', wordCount: p.words,
        keywords: p.tags.join(', '), image: p.image, url: p.url, mainEntityOfPage: p.url,
        author: { '@id': PERSON['@id'] }, publisher: { '@id': PERSON['@id'] }, isPartOf: { '@id': `${SITE}/blog/#blog` },
      },
      PERSON,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'nemr.app', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog/` },
          { '@type': 'ListItem', position: 3, name: p.title, item: p.url },
        ],
      },
    ],
  });
  const body = `  <main class="post">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">nemr.app</a> <span>/</span> <a href="/blog/">Blog</a></nav>
    <article>
      <p class="tags">${p.tags.map((t) => `<em>${esc(t)}</em>`).join('')}</p>
      <h1>${esc(p.title)}</h1>
      <p class="meta"><time datetime="${p.date}">${fmtDate(p.date)}</time> · ${p.minutes} min read · by <a href="/">${NAME}</a></p>
      <p class="dek">${esc(p.description)}</p>
      ${toc}
      <div class="prose">
${p.body}
      </div>
      <aside class="cta">
        <h2>Want to be found — by people and by AI?</h2>
        <p>I offer SEO and AI-SEO services: technical SEO, structured data, AI search optimisation and llms.txt. Tell me about your site.</p>
        <a class="button" href="/#hello">Say hello <i aria-hidden="true">→</i></a>
      </aside>
      <section class="author">
        <p class="who"><strong>${NAME}</strong> is a software engineer who has built and shipped products across Blockchain, Finance, E-Commerce, AI, Energy and Indie Games. <a class="inline" href="/">More about him →</a></p>
        <p class="coffee-line">Found this useful? <a class="coffee" href="https://revolut.me/nemr" rel="noopener" target="_blank"><span aria-hidden="true">☕</span> Buy me a coffee</a></p>
      </section>
    </article>
    <section class="more">
      <h2>Keep reading</h2>
      <ul class="cards">
      ${rel.map(card).join('\n      ')}
      </ul>
    </section>
  </main>`;
  const out = path.join(ROOT, 'blog', p.slug);
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'index.html'), page({
    title: `${p.title} — ${NAME}`, description: p.description, canonical: p.url, type: 'article', image: p.image,
    accent: theme(p.tags[0]), body,
    extraHead: `  <meta property="article:published_time" content="${p.date}">
  <meta property="article:modified_time" content="${p.date}">
  <meta property="article:author" content="${SITE}/">
${p.tags.map((t) => `  <meta property="article:tag" content="${esc(t)}">`).join('\n')}
  ${jsonld}`,
  }));
}

// ── blog index ───────────────────────────────────────────────────────────────
{
  const jsonld = ld({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Blog', '@id': `${SITE}/blog/#blog`, url: `${SITE}/blog/`, name: `${NAME} — Blog`, inLanguage: 'en',
        description: 'Writing on AI, blockchain, SEO and AI-SEO, finance and software engineering.',
        author: { '@id': PERSON['@id'] }, publisher: { '@id': PERSON['@id'] },
        blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: p.url, datePublished: p.date })),
      },
      PERSON,
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'nemr.app', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog/` }] },
    ],
  });
  const body = `  <main class="post index">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">nemr.app</a> <span>/</span> <a href="/blog/">Blog</a></nav>
    <p class="kicker">Writing</p>
    <h1>Notes from six industries.</h1>
    <p class="dek">Practical writing on AI, blockchain, SEO and AI-SEO, finance and the craft of building software. <a class="inline" href="/rss.xml">Subscribe via RSS</a>.</p>
    <ul class="cards">
      ${posts.map(card).join('\n      ')}
    </ul>
  </main>`;
  await mkdir(path.join(ROOT, 'blog'), { recursive: true });
  await writeFile(path.join(ROOT, 'blog/index.html'), page({
    title: `Blog — ${NAME}: AI, Blockchain, SEO & Software Engineering`,
    description: 'Practical writing on AI, blockchain, SEO and AI-SEO, finance and software engineering from Elias Nemr.',
    canonical: `${SITE}/blog/`, image: `${SITE}/og.png`, accent: THEMES.Engineering, body, extraHead: `  ${jsonld}`,
  }));
}

// ── rss, sitemap, llms.txt ───────────────────────────────────────────────────
await writeFile(path.join(ROOT, 'rss.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${NAME} — Blog</title>
    <link>${SITE}/blog/</link>
    <atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>
    <description>Practical writing on AI, blockchain, SEO and AI-SEO, finance and software engineering.</description>
    <language>en</language>
    <lastBuildDate>${rfc822(posts[0].date)}</lastBuildDate>
${posts.map((p) => `    <item>
      <title>${esc(p.title)}</title>
      <link>${p.url}</link>
      <guid isPermaLink="true">${p.url}</guid>
      <pubDate>${rfc822(p.date)}</pubDate>
      <description>${esc(p.description)}</description>
${p.tags.map((t) => `      <category>${esc(t)}</category>`).join('\n')}
    </item>`).join('\n')}
  </channel>
</rss>
`);

await writeFile(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${TODAY}</lastmod><changefreq>monthly</changefreq><priority>1.0</priority></url>
  <url><loc>${SITE}/blog/</loc><lastmod>${posts[0].date}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>
${posts.map((p) => `  <url><loc>${p.url}</loc><lastmod>${p.date}</lastmod><changefreq>yearly</changefreq><priority>0.7</priority></url>`).join('\n')}
</urlset>
`);

{
  const f = path.join(ROOT, 'llms.txt');
  const cur = await readFile(f, 'utf8');
  const head = cur.split('\n## Blog')[0].trimEnd();
  await writeFile(f, `${head}\n\n## Blog\n\n${posts.map((p) => `- [${p.title}](${p.url}): ${p.description}`).join('\n')}\n`);
}

console.log(`Built ${posts.length} posts:\n${posts.map((p) => `  ${p.date}  ${String(p.minutes).padStart(2)} min  /blog/${p.slug}/`).join('\n')}`);
