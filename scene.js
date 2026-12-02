import {
  Scene, PerspectiveCamera, WebGLRenderer, BufferGeometry, BufferAttribute,
  Points, ShaderMaterial, AdditiveBlending, Group, Vector2,
} from './vendor/three.min.js';
import { buildShapes } from './shapes.js';

const VERT = /* glsl */ `
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uTime;
  uniform float uMotion;
  uniform vec2  uMouse;
  uniform float uMouseRadius;
  attribute vec3  aColor;
  attribute float aSeed;
  varying vec3  vColor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float t = uTime * 0.6 + aSeed * 6.2831;
    p += vec3(sin(t * 1.3 + p.y * 1.7), cos(t * 1.1 + p.z * 1.3), sin(t * 0.9 + p.x * 1.9)) * 0.035 * uMotion;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);

    // pointer pushes nearby particles away (view space)
    vec2 d = mv.xy - uMouse;
    float push = smoothstep(uMouseRadius, 0.0, length(d));
    mv.xy += normalize(d + vec2(1e-4)) * push * push * 0.9 * uMotion;

    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (0.6 + 0.8 * fract(aSeed * 7.13)) * (10.0 / -mv.z);
    vColor = aColor;
    vAlpha = 0.55 + 0.45 * fract(aSeed * 3.7);
  }
`;

const FRAG = /* glsl */ `
  varying vec3  vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = pow(smoothstep(0.5, 0.0, d), 1.6);
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

export function createScene(canvas, { reduced = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.z = 11;
  const halfH = Math.tan((38 / 2) * Math.PI / 180) * camera.position.z;

  const N = window.innerWidth < 700 ? 6500 : 11000;
  const shapes = buildShapes(N);

  const uniforms = {
    uSize: { value: 3.1 },
    uPixelRatio: { value: dpr },
    uTime: { value: 0 },
    uMotion: { value: reduced ? 0 : 1 },
    uMouse: { value: new Vector2(999, 999) },
    uMouseRadius: { value: 1.5 },
  };
  const makeMaterial = (extra = {}) =>
    new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { ...uniforms, ...extra },
      transparent: true, depthWrite: false, blending: AdditiveBlending,
    });

  // ── main particle cloud ──────────────────────────────────────────────────
  const cur = new Float32Array(shapes[0].pos);
  const curCol = new Float32Array(shapes[0].col);
  const seeds = new Float32Array(N);
  const rate = new Float32Array(N);
  const swirl = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    seeds[i] = Math.random();
    rate[i] = 1.4 + Math.random() * 3.6;
    swirl[i] = (Math.random() - 0.5) * 1.6;
  }
  const geo = new BufferGeometry();
  const posAttr = new BufferAttribute(cur, 3).setUsage(35048); // DynamicDrawUsage
  const colAttr = new BufferAttribute(curCol, 3).setUsage(35048);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  const cloud = new Points(geo, makeMaterial());
  cloud.frustumCulled = false;

  const rig = new Group();
  rig.add(cloud);
  scene.add(rig);

  // ── background dust ──────────────────────────────────────────────────────
  const DUST = 700;
  const dPos = new Float32Array(DUST * 3), dCol = new Float32Array(DUST * 3), dSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    const r = 6 + Math.random() * 14, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    dPos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.7, r * Math.sin(ph) * Math.sin(th) - 4], i * 3);
    const g = 0.25 + Math.random() * 0.35;
    dCol.set([g * 0.8, g * 0.85, g], i * 3);
    dSeed[i] = Math.random();
  }
  const dGeo = new BufferGeometry();
  dGeo.setAttribute('position', new BufferAttribute(dPos, 3));
  dGeo.setAttribute('aColor', new BufferAttribute(dCol, 3));
  dGeo.setAttribute('aSeed', new BufferAttribute(dSeed, 1));
  const dust = new Points(dGeo, makeMaterial({ uSize: { value: 1.6 }, uMouseRadius: { value: 0 } }));
  dust.frustumCulled = false;
  scene.add(dust);

  // ── state ────────────────────────────────────────────────────────────────
  let current = 0;
  let moving = false;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let sway = 1.1;

  function setWorld(i) {
    if (i === current || !shapes[i]) return;
    current = i;
    if (reduced) {
      cur.set(shapes[i].pos); curCol.set(shapes[i].col);
      posAttr.needsUpdate = colAttr.needsUpdate = true;
      return;
    }
    // a little burst so the morph feels like an event
    for (let k = 0; k < cur.length; k++) cur[k] += (Math.random() - 0.5) * 0.7;
    moving = true;
  }

  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const halfW = halfH * camera.aspect;
    if (w >= 1100) { // keep in sync with the CSS breakpoint
      // widest shape (the candlestick chart) is ~3.5 units each side, and swaying pulls it toward the camera
      rig.position.set(halfW * 0.45, 0, 0);
      rig.scale.setScalar(Math.min(1, halfW * 0.12, (halfH * 0.9) / 3.3));
    } else {
      rig.position.set(0, halfH * 0.42, 0);
      rig.scale.setScalar(Math.min(1, (halfW * 0.82) / 3.6, (halfH * 0.5) / 3.3));
    }
  }
  layout();
  window.addEventListener('resize', layout);

  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    uniforms.uMouse.value.set(pointer.tx * halfH * camera.aspect, pointer.ty * halfH);
  }, { passive: true });
  const away = () => { uniforms.uMouse.value.set(999, 999); pointer.tx = pointer.ty = 0; };
  document.addEventListener('pointerleave', away);
  window.addEventListener('blur', away);

  // ── loop ─────────────────────────────────────────────────────────────────
  let last = performance.now(), time = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    uniforms.uTime.value = time;

    if (moving) {
      const tp = shapes[current].pos, tc = shapes[current].col;
      let busy = false;
      const kc = 1 - Math.exp(-dt * 3);
      for (let i = 0; i < N; i++) {
        const j = i * 3, k = 1 - Math.exp(-dt * rate[i]), s = swirl[i];
        const dx = tp[j] - cur[j], dy = tp[j + 1] - cur[j + 1], dz = tp[j + 2] - cur[j + 2];
        cur[j] += (dx - dz * s) * k;
        cur[j + 1] += dy * k;
        cur[j + 2] += (dz + dx * s) * k;
        curCol[j] += (tc[j] - curCol[j]) * kc;
        curCol[j + 1] += (tc[j + 1] - curCol[j + 1]) * kc;
        curCol[j + 2] += (tc[j + 2] - curCol[j + 2]) * kc;
        if (!busy && dx * dx + dy * dy + dz * dz > 1e-5) busy = true;
      }
      posAttr.needsUpdate = colAttr.needsUpdate = true;
      moving = busy;
    }

    const ease = 1 - Math.exp(-dt * 4);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    sway += ((current === 0 ? 1.1 : 0.7) - sway) * ease;
    const m = reduced ? 0 : 1;
    rig.rotation.y = Math.sin(time * 0.45) * sway * m + pointer.x * 0.35;
    rig.rotation.x = 0.08 - pointer.y * 0.2;
    dust.rotation.y = time * 0.01 * m + pointer.x * 0.05;

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return { setWorld };
}
