// Procedural point-cloud targets — one shape per "world".
// Every shape is built from the same N particles, so the scene can morph between them.

export const WORLDS = [
  { key: 'core',       name: 'Intro',       a: '#7c8cff', b: '#ff6ad5' },
  { key: 'blockchain', name: 'Blockchain',  a: '#ffb020', b: '#ff5a1f' },
  { key: 'finance',    name: 'Finance',     a: '#2be3a0', b: '#ff4d6d' },
  { key: 'ecommerce',  name: 'E-Commerce',  a: '#ff7a9c', b: '#ffd0a6' },
  { key: 'ai',         name: 'AI',          a: '#7a6cff', b: '#3de6ff' },
  { key: 'energy',     name: 'Energy',      a: '#ff8a00', b: '#ffe94d' },
  { key: 'games',      name: 'Indie Games', a: '#c6ff3d', b: '#ff3df0' },
  { key: 'seo',        name: 'SEO & AI-SEO', a: '#38d9ff', b: '#ffd34d' },
];

const TAU = Math.PI * 2;

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

function rot([x, y, z], rx, ry, rz) {
  let c = Math.cos(rx), s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ry); s = Math.sin(ry);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rz); s = Math.sin(rz);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
}

export function buildShapes(N) {
  const rnd = mulberry32(2026);
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.9;

  /** random point on the surface of a w×h×d box centred on the origin */
  const boxSurf = (w, h, d) => {
    const ax = h * d, ay = w * d, az = w * h;
    const r = rnd() * (ax + ay + az);
    const p = [(rnd() - 0.5) * w, (rnd() - 0.5) * h, (rnd() - 0.5) * d];
    const s = rnd() < 0.5 ? -0.5 : 0.5;
    if (r < ax) p[0] = s * w; else if (r < ax + ay) p[1] = s * h; else p[2] = s * d;
    return p;
  };

  // ── 0 · core: a planet with three orbital rings ───────────────────────────
  const core = () => {
    if (rnd() < 0.62) {
      const y = 1 - 2 * rnd(), rr = Math.sqrt(1 - y * y), th = TAU * rnd(), R = 2.25 + (rnd() - 0.5) * 0.16;
      return [Math.cos(th) * rr * R, y * R, Math.sin(th) * rr * R, (y + 1) / 2];
    }
    const k = (rnd() * 3) | 0, th = TAU * rnd(), R = 3.1 + (rnd() - 0.5) * 0.08;
    const p = rot([Math.cos(th) * R, (rnd() - 0.5) * 0.06, Math.sin(th) * R], k * 1.05 + 0.2, k * 0.8, k * 0.9 + 0.3);
    return [...p, k / 2];
  };

  // ── 1 · blockchain: a chain of tumbling wireframe blocks ──────────────────
  const centers = [0, 1, 2, 3, 4].map((i) => [(i - 2) * 1.3, (i - 2) * 0.72, 0]);
  const blockchain = () => {
    if (rnd() < 0.13) {
      const i = (rnd() * 4) | 0, t = rnd(), a = centers[i], b = centers[i + 1];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2], 0.5];
    }
    const i = (rnd() * 5) | 0, S = 1.0, e = (rnd() * 12) | 0, ax = (e / 4) | 0, s = e % 4;
    const q = [0, 0, 0];
    q[ax] = (rnd() - 0.5) * S;
    q[(ax + 1) % 3] = (s & 1 ? 0.5 : -0.5) * S;
    q[(ax + 2) % 3] = (s & 2 ? 0.5 : -0.5) * S;
    const p = rot(q, i * 0.5 + 0.3, i * 0.7 + 0.4, 0.2);
    const c = centers[i];
    return [p[0] + c[0], p[1] + c[1], p[2] + c[2], i / 4];
  };

  // ── 2 · finance: a candlestick chart on an upward run ─────────────────────
  const candles = [ // open, close, low, high
    [-1.3, -0.9, -1.6, -0.6], [-0.9, -1.2, -1.5, -0.7], [-1.2, -0.6, -1.4, -0.4],
    [-0.6, -0.1, -0.8, 0.1], [-0.1, -0.4, -0.7, 0.2], [-0.4, 0.5, -0.6, 0.7],
    [0.5, 0.3, 0.0, 0.9], [0.3, 1.1, 0.1, 1.4], [1.1, 1.7, 0.9, 2.0],
  ];
  const finance = () => {
    const r = rnd();
    const k = (rnd() * 9) | 0, [o, c, lo, hi] = candles[k], x = (k - 4) * 0.7, up = c > o;
    const t = (up ? 0 : 1) + (rnd() - 0.5) * 0.05;
    const yo = -0.2;
    if (r < 0.64) {
      const p = boxSurf(0.42, Math.abs(c - o), 0.42);
      return [p[0] + x, p[1] + (o + c) / 2 + yo, p[2], t];
    }
    if (r < 0.84) return [x + gauss() * 0.01, lo + (hi - lo) * rnd() + yo, gauss() * 0.01, t];
    if (r < 0.92) { // dashed trend line through the closes
      const u = rnd() * 8, i = Math.min(7, u | 0), f = u - i;
      return [(i - 4) * 0.7 + 0.7 * f, candles[i][1] + (candles[i + 1][1] - candles[i][1]) * f + yo, 0.5, 0.5];
    }
    return rnd() < 0.55 ? [-3.5 + rnd() * 7.1, -2.15, 0, 0.5] : [-3.5, -2.15 + rnd() * 4.5, 0, 0.5];
  };

  // ── 3 · e-commerce: a taped parcel ────────────────────────────────────────
  const ecommerce = () => {
    const W = 3.3, H = 2.3, D = 2.5, r = rnd();
    let p, t;
    if (r < 0.74) { p = boxSurf(W, H, D); t = 0.1 + rnd() * 0.3; }
    else {
      const f = rnd(), tw = (rnd() - 0.5) * 0.55;
      p = f < 0.5 ? [tw, H / 2, (rnd() - 0.5) * D] : [tw, (rnd() - 0.5) * H, f < 0.75 ? D / 2 : -D / 2];
      t = 1;
    }
    const q = rot(p, 0.38, 0.55, 0);
    return [q[0], q[1] - 0.1, q[2], t];
  };

  // ── 4 · ai: a small neural network ────────────────────────────────────────
  const layers = [3, 5, 6, 5, 3];
  const nodes = layers.map((n, li) =>
    Array.from({ length: n }, (_, j) => [(li - 2) * 1.5, (j - (n - 1) / 2) * 0.95, (rnd() - 0.5) * 1.8]));
  const conns = [];
  for (let l = 0; l < nodes.length - 1; l++) for (const a of nodes[l]) for (const b of nodes[l + 1]) conns.push([a, b]);
  const flat = nodes.flat();
  const ai = () => {
    if (rnd() < 0.4) {
      const n = flat[(rnd() * flat.length) | 0], R = 0.16;
      const th = TAU * rnd(), y = 1 - 2 * rnd(), rr = Math.sqrt(1 - y * y), rad = R * Math.cbrt(rnd());
      return [n[0] + Math.cos(th) * rr * rad, n[1] + y * rad, n[2] + Math.sin(th) * rr * rad, (n[0] + 3) / 6];
    }
    const [a, b] = conns[(rnd() * conns.length) | 0], t = rnd();
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + gauss() * 0.012, a[2] + (b[2] - a[2]) * t, (a[0] + (b[0] - a[0]) * t + 3) / 6];
  };

  // ── 5 · energy: a lightning bolt inside a dashed ring ─────────────────────
  const BOLT = [[0.15, 1], [0.55, 1], [0.2, 0.15], [0.55, 0.15], [-0.35, -1], [-0.1, -0.1], [-0.5, -0.1]];
  const inBolt = (x, y) => {
    let inside = false;
    for (let i = 0, j = BOLT.length - 1; i < BOLT.length; j = i++) {
      const [xi, yi] = BOLT[i], [xj, yj] = BOLT[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const energy = () => {
    if (rnd() < 0.7) {
      let x, y;
      do { x = -0.5 + rnd() * 1.05; y = -1 + rnd() * 2; } while (!inBolt(x, y));
      return [(x - 0.03) * 2.5, y * 2.5, (rnd() - 0.5) * 0.5, (y + 1) / 2];
    }
    let th;
    do { th = rnd(); } while ((th * 16) % 1 > 0.58);
    th *= TAU;
    const R = 3.05 + gauss() * 0.04;
    return [Math.cos(th) * R, Math.sin(th) * R, gauss() * 0.08, 0.85];
  };

  // ── 6 · indie games: a voxel space invader ────────────────────────────────
  const SPRITE = [
    '..#.....#..',
    '...#...#...',
    '..#######..',
    '.##.###.##.',
    '###########',
    '#.#######.#',
    '#.#.....#.#',
    '...##.##...',
  ];
  const cells = [];
  SPRITE.forEach((row, ry) => [...row].forEach((ch, cx) => ch === '#' && cells.push([cx, ry])));
  const C = 0.36;
  const games = () => {
    if (rnd() < 0.07) { // a stream of lasers below
      const k = (rnd() * 3) | 0;
      return [(rnd() - 0.5) * 0.14, -2.35 - k * 0.45 + (rnd() - 0.5) * 0.28, (rnd() - 0.5) * 0.14, 0.5];
    }
    const [cx, ry] = cells[(rnd() * cells.length) | 0];
    return [
      (cx - 5 + (rnd() - 0.5) * 0.86) * C,
      (3.5 - ry + (rnd() - 0.5) * 0.86) * C + 0.5,
      (rnd() - 0.5) * C * 0.9,
      ry / 7,
    ];
  };

  // ── 7 · seo & ai-seo: a magnifying glass with an AI sparkle inside ────────
  const LC = [-0.45, 0.5], LR = 1.95, HA = -Math.PI / 4;
  const seo = () => {
    const r = rnd();
    if (r < 0.4) { // lens rim
      const th = TAU * rnd(), R = LR + gauss() * 0.035;
      return [LC[0] + Math.cos(th) * R, LC[1] + Math.sin(th) * R, gauss() * 0.1, (Math.sin(th) + 1) / 2 * 0.5];
    }
    if (r < 0.55) { // handle
      const d = LR + 0.08 + rnd() * 1.6;
      return [LC[0] + Math.cos(HA) * d + gauss() * 0.1, LC[1] + Math.sin(HA) * d + gauss() * 0.1, gauss() * 0.1, 0.25];
    }
    // four-point sparkle (astroid) filling the lens
    const th = TAU * rnd(), s = Math.sqrt(rnd()) * 1.25;
    return [LC[0] + Math.pow(Math.cos(th), 3) * s, LC[1] + Math.pow(Math.sin(th), 3) * s, gauss() * 0.07, 0.75 + rnd() * 0.25];
  };

  const samplers = [core, blockchain, finance, ecommerce, ai, energy, games, seo];

  return samplers.map((sample, wi) => {
    const A = rgb(WORLDS[wi].a), B = rgb(WORLDS[wi].b);
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const p = sample();
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
      const t = clamp01(p[3]);
      col[i * 3] = A[0] + (B[0] - A[0]) * t;
      col[i * 3 + 1] = A[1] + (B[1] - A[1]) * t;
      col[i * 3 + 2] = A[2] + (B[2] - A[2]) * t;
    }
    return { pos, col };
  });
}
