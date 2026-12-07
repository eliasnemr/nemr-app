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

// ── "Say hello" → contact form dialog (mailto links remain as a no-JS fallback) ──
const dlg = document.getElementById('hello');
const form = document.getElementById('hello-form');
const status = form.querySelector('.status');
const submit = form.querySelector('[type=submit]');
let openedAt = 0;

function setStatus(text, err = false) {
  status.className = 'status' + (err ? ' err' : '');
  status.textContent = text;
}

if (typeof dlg.showModal === 'function') {
  const openHello = () => {
    if (dlg.open) return;
    dlg.classList.remove('sent');
    setStatus('');
    openedAt = Date.now();
    dlg.showModal();
    form.elements.name.focus();
  };
  document.querySelectorAll('[data-open-hello]').forEach((a) =>
    a.addEventListener('click', (e) => { e.preventDefault(); openHello(); }));
  // deep link, used by the "Say hello" buttons on blog pages
  const fromHash = () => { if (location.hash === '#hello') { history.replaceState(null, '', location.pathname); openHello(); } };
  fromHash();
  window.addEventListener('hashchange', fromHash);
  dlg.querySelector('[data-close-hello]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // backdrop click

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    submit.disabled = true;
    setStatus('Sending…');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, t: openedAt }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out.error || 'Something went wrong.');
      form.reset();
      dlg.classList.add('sent');
      setStatus("Thanks — message sent. I'll get back to you soon.");
    } catch (err) {
      setStatus(`${err.message} You can also email hello@nemr.app.`, true);
    } finally {
      submit.disabled = false;
    }
  });
}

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
