import * as clock from './core/clock.js';
import { parseHash, parseQuery } from './core/api.js';
import { Rotation } from './core/rotation.js';
import { Standby } from './core/standby.js';

const cfg = parseHash(location.hash);
const q = parseQuery(location.search);
clock.setOverride(q.date, q.time);

const ORDER = ['home', 'bins', 'weather', 'flights', 'christmas', 'calendar'];
const ctx = { cfg, q, clock };
const $ = (id) => document.getElementById(id);
const stage = $('stage');

const mods = await Promise.all(ORDER.map((id) => import(`./pages/${id}.js`)));
let pages = mods.map((m) => ({ def: m.default, inst: m.default.create(ctx) }));
// Christmas page only in season (15 Sep – 26 Dec) unless forced via ?page=
function inSeason() {
  const t = clock.today(); return (t.month > 9 || (t.month === 9 && t.day >= 15)) && !(t.month === 12 && t.day > 26);
}
pages = pages.filter((p) => p.def.id !== 'christmas' || inSeason() || q.page === 'christmas');
for (const p of pages) stage.appendChild(p.inst.el);
$('dots').innerHTML = pages.map((p, i) => `<button data-go="${p.def.id}" data-i="${i}">${p.def.tab || p.def.title}</button>`).join('');

const rot = new Rotation({ count: pages.length });
let current = -1;
function show(i) {
  if (current >= 0) { pages[current].inst.el.classList.remove('active'); pages[current].inst.onHide(); }
  current = i;
  const p = pages[i];
  p.inst.el.classList.add('active'); p.inst.onShow();
  $('title').textContent = p.def.title;
  [...$('dots').children].forEach((d, k) => d.classList.toggle('on', k === i));
}
const startIdx = Math.max(0, pages.findIndex((p) => p.def.id === q.page));
rot.index = startIdx; rot.start(Date.now()); show(startIdx);

// Tap any [data-go="pageId"] (tabs, home tiles) to jump to that page
function goTo(id) {
  const i = pages.findIndex((p) => p.def.id === id); if (i < 0) return;
  const now = Date.now(); standby.touch(now); show(rot.go(i, now)); rot.pause(now);
}
document.addEventListener('click', (e) => { const t = e.target.closest('[data-go]'); if (t) goTo(t.dataset.go); });

// Input: tap pauses, swipe moves
const standby = new Standby();
let x0 = null, y0 = null, t0 = 0;
function endSwipe(x, y) {
  if (x0 === null) return;
  const now = Date.now(); standby.touch(now);
  const dx = x - x0, dy = y - y0; x0 = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) { show(rot.go(rot.index + (dx < 0 ? 1 : -1), now)); rot.pause(now); }
  else rot.pause(now);
}
// Pointer events with touch-action:pan-y (see CSS) so horizontal swipes reach us instead of the browser.
stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); });
stage.addEventListener('pointerup', (e) => endSwipe(e.clientX, e.clientY));
stage.addEventListener('pointercancel', () => { x0 = null; });
// Fallback for WebViews without pointer events on touch
stage.addEventListener('touchstart', (e) => { if (x0 === null) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, { passive: true });
stage.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; endSwipe(t.clientX, t.clientY); }, { passive: true });

function tick() {
  const now = Date.now();
  const d = clock.now();
  $('clock').textContent = clock.hhmm(d);
  $('standby-clock').textContent = clock.hhmm(d);
  const dim = standby.shouldDim({ night: clock.isNight(d), now });
  $('standby').hidden = !dim;
  const n = rot.tick(now); if (n !== null) show(n);
  let stale = false;
  for (const p of pages) { p.inst.tick(now); if (p.inst.isStale()) stale = true; }
  $('stale').hidden = !stale;
  $('wifi').classList.toggle('off', !navigator.onLine);
}
setInterval(tick, 1000); tick();

// Daily 03:00 self-reload to pick up deployed updates
let lastDay = clock.today().iso;
setInterval(() => {
  const t = clock.today();
  if (t.hour === 3 && t.minute === 0 && lastDay !== t.iso + 'r') { lastDay = t.iso + 'r'; location.reload(); }
}, 30_000);
