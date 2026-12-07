// Generates favicon.svg, favicon.ico (48+96 px, PNG-in-ICO), favicon-96.png and apple-touch-icon.png from one SVG.
// Needs `sharp` (not a site dependency): SHARP_DIR=/path/with/sharp node scripts/favicons.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sharp = createRequire((process.env.SHARP_DIR || ROOT) + '/')('sharp');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#07070b"/><path d="M18 46V18l28 28V18" fill="none" stroke="#8b8bff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`;
writeFileSync(join(ROOT, 'favicon.svg'), svg);

const png = (size) => sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toBuffer();
const [p48, p96, p180] = await Promise.all([png(48), png(96), png(180)]);
writeFileSync(join(ROOT, 'favicon-96.png'), p96);
// Apple touch icons are not rounded by the site: give iOS a full-bleed square.
const squareSvg = svg.replace('rx="16"', 'rx="0"');
writeFileSync(join(ROOT, 'apple-touch-icon.png'), await sharp(Buffer.from(squareSvg), { density: 384 }).resize(180, 180).png().toBuffer());

// ICO container with PNG payloads (supported by all current browsers and Google's favicon crawler).
const images = [[48, p48], [96, p96]];
const header = Buffer.alloc(6); header.writeUInt16LE(1, 2); header.writeUInt16LE(images.length, 4);
let offset = 6 + 16 * images.length;
const dir = images.map(([s, buf]) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(s, 0); e.writeUInt8(s, 1); e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
  e.writeUInt32LE(buf.length, 8); e.writeUInt32LE(offset, 12); offset += buf.length; return e;
});
writeFileSync(join(ROOT, 'favicon.ico'), Buffer.concat([header, ...dir, ...images.map(([, b]) => b)]));
console.log('favicons written');
