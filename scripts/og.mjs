// Generates a 1200×630 share image per blog post → blog/<slug>/og.png
// Needs the `sharp` package, which is NOT a dependency of the site. Point SHARP_DIR at any folder that has it:
//   (cd /tmp/og && npm i sharp) && SHARP_DIR=/tmp/og node scripts/og.mjs && node scripts/build-blog.mjs

import { readdir, readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sharp = createRequire((process.env.SHARP_DIR || ROOT) + '/')('sharp');

const THEMES = {
  AI: ['#7a6cff', '#3de6ff'], Blockchain: ['#ffb020', '#ff5a1f'], SEO: ['#38d9ff', '#ffd34d'],
  Finance: ['#2be3a0', '#ff4d6d'], 'E-Commerce': ['#ff7a9c', '#ffd0a6'], Energy: ['#ff8a00', '#ffe94d'],
  'Indie Games': ['#c6ff3d', '#ff3df0'], Engineering: ['#7c8cff', '#ff6ad5'],
};
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function wrap(text, max) {
  const lines = []; let cur = '';
  for (const w of text.split(' ')) { if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  return cur ? [...lines, cur] : lines;
}

const dir = path.join(ROOT, 'content/posts');
for (const f of (await readdir(dir)).filter((f) => f.endsWith('.html'))) {
  const slug = f.replace(/\.html$/, '');
  const src = await readFile(path.join(dir, f), 'utf8');
  const meta = Object.fromEntries(src.match(/^---\n([\s\S]*?)\n---/)[1].split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  const tags = meta.tags.split(',').map((t) => t.trim());
  const [a, b] = (THEMES[tags[0]] || THEMES.Engineering);
  const A = hex(a), B = hex(b);
  let seed = 0; for (const ch of slug) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const rnd = rng(seed);

  // a loose swirl of particles on the right, coloured along the theme gradient
  let dots = '';
  for (let i = 0; i < 2200; i++) {
    const t = rnd(), ang = rnd() * Math.PI * 2, r = 80 + Math.pow(rnd(), 0.6) * 330 * (0.55 + 0.45 * Math.sin(ang * 3 + seed % 7));
    const x = 930 + Math.cos(ang) * r * 1.05, y = 330 + Math.sin(ang) * r * 0.9;
    const c = mix(A, B, t);
    dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.6 + rnd() * 1.3).toFixed(2)}" fill="rgb(${c})" opacity="${(0.25 + rnd() * 0.7).toFixed(2)}"/>`;
  }
  const lines = wrap(meta.title, 24).slice(0, 4);
  const size = lines.length > 3 ? 56 : 64;
  const title = lines.map((l, i) => `<text x="72" y="${215 + i * (size + 10)}" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="${size}" font-weight="700" letter-spacing="-2" fill="#ecebf5">${esc(l)}</text>`).join('');
  const chips = tags.slice(0, 3).map((t, i) => {
    const x = 72 + tags.slice(0, i).reduce((s, q) => s + q.length * 12 + 56, 0), w = t.length * 12 + 44;
    return `<rect x="${x}" y="500" width="${w}" height="36" rx="18" fill="none" stroke="${a}" stroke-opacity=".5"/><text x="${x + w / 2}" y="523" text-anchor="middle" font-family="Menlo, Courier New, monospace" font-size="14" letter-spacing="2" fill="${a}">${esc(t.toUpperCase())}</text>`;
  }).join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><radialGradient id="g" cx="78%" cy="52%" r="55%"><stop offset="0" stop-color="${a}" stop-opacity=".22"/><stop offset="1" stop-color="#07070b" stop-opacity="0"/></radialGradient></defs>
<rect width="1200" height="630" fill="#07070b"/><rect width="1200" height="630" fill="url(#g)"/>${dots}
<text x="72" y="92" font-family="Menlo, Courier New, monospace" font-size="24" font-weight="700" fill="#ecebf5">nemr<tspan fill="${a}">.app</tspan><tspan fill="#9b99b5" font-weight="400"> / blog</tspan></text>
${title}
${chips}
<text x="72" y="590" font-family="Menlo, Courier New, monospace" font-size="16" letter-spacing="2" fill="#9b99b5">ELIAS NEMR · SOFTWARE ENGINEER</text>
</svg>`;
  const out = path.join(ROOT, 'blog', slug);
  await mkdir(out, { recursive: true });
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(out, 'og.png'));
  console.log('og', slug);
}
