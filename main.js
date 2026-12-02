import { WORLDS } from './shapes.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const panels = [...document.querySelectorAll('.panel')];
const railLinks = [...document.querySelectorAll('.rail a')];

document.getElementById('year').textContent = new Date().getFullYear();
panels.forEach((p) => [...p.querySelector('.copy').children].forEach((el, i) => el.style.setProperty('--i', i)));

// chip dots take their world's colour
document.querySelectorAll('.chips a').forEach((a) => a.style.setProperty('--c', WORLDS[+a.dataset.world].a));

// ── 3D scene (page works fine without it) ────────────────────────────────
let scene = null;
let activeWorld = 0;
let hoverWorld = null;
const show = () => scene?.setWorld(hoverWorld ?? activeWorld);

import('./scene.js')
  .then((m) => {
    scene = m.createScene(document.getElementById('stage'), { reduced });
    show();
  })
  .catch((err) => {
    console.warn('WebGL scene unavailable:', err);
    root.classList.add('no-webgl');
  });

// ── scroll → active panel → world ────────────────────────────────────────
function activate(panel) {
  const idx = panels.indexOf(panel);
  panels.forEach((p) => p.classList.toggle('is-active', p === panel));
  railLinks.forEach((a, i) => a.classList.toggle('on', i === idx));
  activeWorld = +panel.dataset.world;
  const w = WORLDS[activeWorld];
  root.style.setProperty('--accent', w.a);
  root.style.setProperty('--accent2', w.b);
  show();
}

const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && activate(e.target)),
  { rootMargin: '-50% 0px -50% 0px' },
);
panels.forEach((p) => io.observe(p));
activate(panels[0]);

// ── hover a chip to preview that world ───────────────────────────────────
document.querySelectorAll('.chips a, a[data-world]').forEach((a) => {
  const w = +a.dataset.world;
  const on = () => { hoverWorld = w; show(); };
  const off = () => { hoverWorld = null; show(); };
  a.addEventListener('pointerenter', on);
  a.addEventListener('pointerleave', off);
  a.addEventListener('focus', on);
  a.addEventListener('blur', off);
});
