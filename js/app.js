import * as clock from './core/clock.js';
import { parseHash, parseQuery } from './core/api.js';
import { Rotation } from './core/rotation.js';
import { Standby } from './core/standby.js';
import * as cache from './core/cache.js';
import { sources } from './core/scheduler.js';
import { ui } from './ui/icons.js';
import { renderNight } from './ui/night.js';
import { openAddEvent } from './ui/addEventSheet.js';
var anyStale = false, staleNames = [];

const cfg = parseHash(location.hash);
const q = parseQuery(location.search);
clock.setOverride(q.date, q.time);

const ORDER = ['home', 'calendar', 'weather', 'bins', 'flights', 'universe', 'christmas'];
const DOCK_ICON = { home: 'home', calendar: 'calendar', weather: 'weather', bins: 'bins', flights: 'plane', universe: 'planet', christmas: 'tree' };
const app = document.getElementById('app');
let toastTimer = 0;
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2000); }
const ctx = { cfg, q, clock, toast, sheetRoot: document.getElementById('sheet-root'), sheetOpen: false };
ctx.openAddEvent = () => openAddEvent(ctx);
// The UI is laid out at 1280x800 and scaled to fit whatever the WebView reports
function fit() { if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) return; const s = Math.min(innerWidth / 1280, innerHeight / 800); app.style.transform = `translate(${(innerWidth - 1280 * s) / 2}px,${(innerHeight - 800 * s) / 2}px) scale(${s})`; }
addEventListener('resize', fit); addEventListener('focusout', () => setTimeout(fit, 300)); fit();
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
$('dock').innerHTML = pages.map((p, i) => `<button data-go="${p.def.id}" data-i="${i}">${ui(DOCK_ICON[p.def.id], 20)}<span>${p.def.tab || p.def.title}</span></button>`).join('');

const rot = new Rotation({ count: pages.length });
let current = -1;
function show(i) {
  if (current >= 0) { pages[current].inst.el.classList.remove('active'); pages[current].inst.onHide(); }
  current = i;
  const p = pages[i];
  p.inst.el.classList.add('active'); p.inst.onShow();
  [...$('dock').children].forEach((d, k) => d.classList.toggle('on', k === i));
  drawStatus();
}
const startIdx = Math.max(0, pages.findIndex((p) => p.def.id === q.page));
rot.index = startIdx; rot.start(Date.now()); show(startIdx);

// Tap any [data-go="pageId"] (tabs, home tiles) to jump to that page
function goTo(id) {
  const i = pages.findIndex((p) => p.def.id === id); if (i < 0) return;
  const now = Date.now(); standby.touch(now); show(rot.go(i, now)); rot.pause(now);
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-add]')) return; const t = e.target.closest('[data-go]'); if (t) goTo(t.dataset.go); });
// Tap fallback that doesn't depend on a synthesised click (some touch drivers jitter and suppress it)
let tapStart = null;
const tapPoint = (e) => (e.changedTouches ? e.changedTouches[0] : e.touches?.[0]) || e;
document.addEventListener('pointerdown', (e) => { tapStart = { x: e.clientX, y: e.clientY }; }, true);
document.addEventListener('touchstart', (e) => { const t = tapPoint(e); tapStart = { x: t.clientX, y: t.clientY }; }, { capture: true, passive: true });
function tapEnd(e) {
  if (!tapStart) return; const t = tapPoint(e); const moved = Math.hypot(t.clientX - tapStart.x, t.clientY - tapStart.y); tapStart = null;
  if (moved > 40) return;
  const hit = document.elementFromPoint(t.clientX, t.clientY);
  if (hit?.closest('[data-add]')) { ctx.openAddEvent?.(); return; }
  const el = hit?.closest('[data-go]'); if (el) goTo(el.dataset.go);
}
document.addEventListener('pointerup', tapEnd, true);
document.addEventListener('touchend', tapEnd, { capture: true, passive: true });

// ?debug=1 shows the last touch events on screen (for diagnosing the tablet)
if (q.debug) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:0;bottom:0;right:0;z-index:99;background:#000c;color:#0f0;font:16px monospace;padding:6px;white-space:pre-wrap';
  document.body.appendChild(box); const log = [];
  for (const n of ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel', 'click']) {
    document.addEventListener(n, (e) => { const t = tapPoint(e); log.push(`${n}@${Math.round(t.clientX)},${Math.round(t.clientY)}${e.touches ? ' n=' + e.touches.length : ''}`); if (log.length > 8) log.shift(); box.textContent = log.join('\n'); }, true);
  }
}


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

function lastSync() {
  let t = 0; for (const k of ['weather', 'bins', 'calendar']) t = Math.max(t, cache.load(k)?.t || 0); return t;
}
function drawStatus() {
  const st = $('status'), p = pages[current]; if (!p) return;
  const now = Date.now(), d = clock.now(), ls = lastSync();
  st.classList.toggle('stale', anyStale);
  if (p.def.id === 'home') {
    const mins = Math.max(0, Math.round((now - ls) / 60000));
    const bad = sources.filter(x => x.lastError).map(x => `${x.id}: ${x.lastError}`).join(' · ');
    const late = bad || staleNames.join(', ');
    const text = anyStale ? `${late || 'Not updating'} · last sync ${clock.hhmm(new Date(ls || now))}` : (!ls ? 'Connecting…' : mins < 1 ? 'Synced just now' : `Synced ${mins} min ago`);
    st.innerHTML = `<span class="dot"></span><span>${text}</span>`;
  } else {
    st.innerHTML = `<span class="clk">${clock.hhmm(d)}</span><span style="color:${anyStale ? 'var(--stale)' : 'var(--text-3)'}">${ui('wifi', 20)}</span>`;
  }
}
let nightShown = false;
function tick() {
  const now = Date.now();
  const d = clock.now();
  if (ctx.sheetOpen) { rot.pause(now); standby.touch(now); }
  const dim = standby.shouldDim({ night: clock.isNight(d), now });
  const nt = $('night');
  if (dim) { nt.innerHTML = renderNight(clock, clock.hhmm(d)); }
  nt.hidden = !dim; nightShown = dim;
  document.documentElement.classList.toggle('is-night', dim);
  const n = rot.tick(now); if (n !== null) show(n);
  const names = [];
  for (const p of pages) { p.inst.tick(now); if (p.inst.isStale()) names.push(p.def.tab || p.def.title); }
  staleNames = names; anyStale = names.length > 0 || sources.some(x => x.lastError);
  drawStatus();
}
$('night').addEventListener('pointerup', () => standby.touch(Date.now()));
$('night').addEventListener('touchend', () => standby.touch(Date.now()), { passive: true });
setInterval(tick, 1000); tick();

// Daily 03:00 self-reload to pick up deployed updates
let lastDay = clock.today().iso;
setInterval(() => {
  const t = clock.today();
  if (t.hour === 3 && t.minute === 0 && lastDay !== t.iso + 'r') { lastDay = t.iso + 'r'; location.reload(); }
}, 30_000);

// Self-update: Pages caches files for ~10 min and WebViews cling to index.html, so poll a tiny
// uncached version file and reload (with a unique URL) when a newer deploy is live.
const myVersion = new URL(import.meta.url).searchParams.get('v');
async function checkVersion() {
  if (!myVersion || ctx.sheetOpen || Date.now() - standby.lastTouch < 60_000) return;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const j = await r.json();
    if (j && j.v && j.v !== myVersion) { const u = new URL(location.href); u.searchParams.set('r', j.v); location.replace(u.toString()); }
  } catch { /* offline: try again next time */ }
}
setInterval(checkVersion, 5 * 60_000); setTimeout(checkVersion, 20_000);
