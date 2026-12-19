import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON, hubUrl } from '../core/api.js';
import { eventsByDay, monthGrid, personColour, splitSuggested, shiftMonth, involves } from '../logic/calendar.js';
import { addDaysISO as shiftDay } from '../core/clock.js';
import { PEOPLE_ORDER } from '../logic/addEvent.js';
import { esc, tint, onTap } from '../ui/util.js';
import { ui } from '../ui/icons.js';

const MAX_PILLS = 2;
const dayOf = (s) => s.slice(0, 10);
const longDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); };
const monthName = (iso) => { const [y, m] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }); };

// Choosing a child also shows the group events that include them (Alexa -> "Alexa & Violet" and "All children").
const matches = (e, filter) => !filter || !filter.size || [...filter].some((p) => involves(e.person, p));

function pill(e, iso, col) {
  const c = personColour(e.person), multi = dayOf(e.end || e.start) !== dayOf(e.start);
  const sug = e.cal === 'suggested' ? ' sug' : '';
  if (!multi) return `<div class="pl${sug}" style="background:${tint(c, 0.22)};${sug ? `border-color:${c}` : ''}"><i style="background:${c}"></i><span>${esc(e.title)}</span></div>`;
  const first = iso === dayOf(e.start), last = iso === dayOf(e.end);
  const left = first || col === 0, right = last || col === 6;
  const label = first || col === 0 ? esc(e.title) : '&nbsp;';
  return `<div class="pl bar${sug}${left ? ' l' : ''}${right ? ' r' : ''}" style="background:${tint(c, 0.28)};${sug ? `border-color:${c}` : ''}"><span>${label}</span></div>`;
}

export function renderMonth(events, todayISO, state = {}) {
  const filter = state.filter, view = state.view || todayISO, sel = state.sel || (view.slice(0, 7) === todayISO.slice(0, 7) ? todayISO : '');
  const shown = (events || []).filter((e) => matches(e, filter));
  const byDay = eventsByDay(shown);
  const cur = view.slice(0, 7);
  const weeks = monthGrid(view);
  const head = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-dow">${d}</div>`).join('');
  const cells = weeks.map((w) => w.map((iso, col) => {
    const evs = (byDay[iso] || []).slice().sort((a, b) => (dayOf(b.end || b.start) !== dayOf(b.start)) - (dayOf(a.end || a.start) !== dayOf(a.start)));
    const pills = evs.slice(0, MAX_PILLS).map((e) => pill(e, iso, col)).join('');
    const more = evs.length > MAX_PILLS ? `<div class="pl-more">+${evs.length - MAX_PILLS}</div>` : '';
    const cls = ['cal-cell', iso.slice(0, 7) !== cur ? 'other' : '', iso === todayISO ? 'today' : '', iso === sel ? 'sel' : ''].join(' ');
    return `<div class="${cls}" data-day="${iso}"><div class="dn"><b>${+iso.slice(8)}</b></div>${pills}${more}</div>`;
  }).join('')).join('');
  return `<div class="cal-grid${weeks.length > 5 ? ' tight' : ''}" style="grid-template-rows:26px repeat(${weeks.length},${weeks.length > 5 ? 92 : 104}px)">${head}${cells}</div>`;
}

export function renderSuggested(suggested, idx = 0) {
  if (!suggested.length) return '';
  const i = Math.min(idx, suggested.length - 1), e = suggested[i], c = personColour(e.person);
  const when = `${longDay(dayOf(e.start))}${e.allDay ? '' : ' · ' + e.start.slice(11, 16)}`;
  return `<div class="card rv" data-id="${esc(e.id)}"><div class="rv-h"><span class="label" style="color:#FF6482">From school email</span><span class="rv-n">${i + 1} of ${suggested.length}</span></div><div class="rv-t">${esc(e.title)}</div><div class="rv-s"><i style="background:${c}"></i>${esc(e.person || 'Family')} · ${when}</div><div class="rv-b"><button data-act="decline">Dismiss</button><button class="ok" data-act="approve">Add to calendar</button></div></div>`;
}

const shortDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };

export function renderSearch(sr) {
  if (!sr || sr.q.length < 2) return '<div class="card dc"><div class="label">Search</div><div class="dc-none">Type at least 2 letters</div></div>';
  if (sr.busy) return '<div class="card dc"><div class="label">Search</div><div class="dc-none">Searching…</div></div>';
  if (sr.error) return '<div class="card dc"><div class="label">Search</div><div class="dc-none">Couldn’t search just now</div></div>';
  const rows = (sr.events || []).slice(0, 6).map((e) => { const c = personColour(e.person); return `<div class="dc-row hit" data-hit="${dayOf(e.start)}"><i style="background:${c}"></i><div><b>${esc(e.title)}</b><span>${shortDay(dayOf(e.start))}${e.allDay ? '' : ' · ' + e.start.slice(11, 16)}${e.person ? ' · ' + esc(e.person) : ''}</span></div></div>`; }).join('') || '<div class="dc-none">No matches</div>';
  const extra = (sr.events || []).length > 6 ? `<div class="dc-more">+${sr.events.length - 6} more — try a longer search</div>` : '';
  return `<div class="card dc"><div class="label">Results</div>${rows}${extra}</div>`;
}

function dayCard(events, iso, todayISO, filter) {
  const evs = (eventsByDay((events || []).filter((e) => e.cal !== 'suggested' && matches(e, filter)))[iso] || []).slice(0, 5);
  const rows = evs.map((e) => { const c = personColour(e.person); return `<div class="dc-row"><i style="background:${c}"></i><div><b>${esc(e.title)}</b><span>${e.allDay ? 'All day' : e.time}${e.person ? ' · ' + esc(e.person) : ''}${e.location ? ' · ' + esc(e.location) : ''}</span></div></div>`; }).join('') || '<div class="dc-none">Nothing planned</div>';
  return `<div class="card dc"><div class="label">${iso === todayISO ? 'Today' : 'Selected'}</div><div class="dc-d">${longDay(iso)}</div>${rows}</div>`;
}

export function renderCalendar(data, state, todayISO) {
  const events = state.events || data?.events || [];
  const { suggested } = splitSuggested(data?.events || []);
  const view = state.view || todayISO, isCur = view.slice(0, 7) === todayISO.slice(0, 7);
  const chips = PEOPLE_ORDER.map((p) => { const on = state.filter?.has(p); const c = personColour(p); return `<button class="chp${on ? ' on' : ''}" data-chip="${p}" style="${on ? `background:${tint(c, 0.22)};border-color:${c}` : ''}"><i style="background:${c}"></i>${p}</button>`; }).join('');
  const dayIso = state.sel || (isCur ? todayISO : view.slice(0, 8) + '01');
  const panel = state.search?.q ? renderSearch(state.search) : dayCard(events, dayIso, todayISO, state.filter);
  const q = esc(state.search?.q || '');
  return `<div class="pg c-pg"><div class="c-head"><button class="nav" data-nav="-1" aria-label="Previous month">${ui('chev-l', 24)}</button><div class="c-title"><b>${monthName(view)}</b><span>${view.slice(0, 4)}</span></div><button class="nav" data-nav="1" aria-label="Next month">${ui('chev-r', 24)}</button>${isCur ? '' : '<button class="chp today-btn" data-today>Today</button>'}<div class="c-chips">${chips}</div></div><div class="c-body"><div class="c-main">${renderMonth(events, todayISO, state)}</div><div class="c-side"><div class="sbox">${ui('search', 20)}<input class="sin" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Search events" value="${q}" maxlength="40">${q ? '<button class="sx" data-sx aria-label="Clear search">×</button>' : ''}</div><button class="new-btn" data-new>${ui('plus', 22)}<span>New event</span></button><div data-panel>${panel}</div>${renderSuggested(suggested, state.review || 0)}</div></div></div>`;
}

export default {
  id: 'calendar', tab: 'Calendar', title: 'Calendar',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page'; el.style.setProperty('--glow', 'rgba(255,55,95,.07)');
    let data = null;
    const todayISO = () => ctx.clock.today().iso;
    const state = { sel: null, filter: new Set(), review: 0, view: null, events: null, search: null };
    const extra = new Map(); // 'YYYY-MM' -> { t, events }
    let seq = 0, timer = 0, dirty = false;
    const configured = ctx.cfg.api && ctx.cfg.key;
    el.innerHTML = `<div class="empty">${configured ? 'Loading…' : 'Add #key=…&api=… to the start URL'}</div>`;

    const searching = () => !!el.querySelector('.sin') && document.activeElement === el.querySelector('.sin');
    const merged = () => { const seen = new Set(), out = []; for (const e of [...(data?.events || []), ...[...extra.values()].flatMap((x) => x.events)]) { const k = e.id + '|' + e.start; if (!seen.has(k)) { seen.add(k); out.push(e); } } return out; };
    const draw = () => {
      if (!data) return;
      if (searching()) { dirty = true; return; }
      dirty = false; state.events = merged();
      el.innerHTML = renderCalendar(data, state, todayISO());
    };
    const drawPanel = () => { const p = el.querySelector('[data-panel]'); if (p) p.innerHTML = state.search?.q ? renderSearch(state.search) : ''; if (p && !state.search?.q) draw(); };
    const refresh = () => { src.sched.lastAttempt = 0; src.tick(Date.now()); };
    ctx.refreshCalendar = () => { extra.clear(); refresh(); };

    const baseCovers = (ym) => { const t = todayISO(); return ym === t.slice(0, 7) || ym === shiftMonth(t, 1).slice(0, 7); };
    async function loadView() {
      const view = state.view || todayISO(), ym = view.slice(0, 7);
      if (baseCovers(ym)) return;
      const hit = extra.get(ym);
      if (hit && Date.now() - hit.t < 5 * 60_000) return;
      const weeks = monthGrid(view), from = weeks[0][0], last = weeks[weeks.length - 1][6];
      const to = shiftDay(last, 1), my = ++seq;
      try {
        const j = await getJSON(hubUrl(ctx.cfg, 'calendar', { from, to }), { timeout: 20_000 });
        if (j.error) throw new Error(j.error);
        extra.set(ym, { t: Date.now(), events: j.events || [] });
        if (my === seq || (state.view || '').slice(0, 7) === ym) draw();
      } catch { ctx.toast?.('Couldn’t load that month'); }
    }
    const go = (view) => { state.view = view; state.sel = null; draw(); loadView(); };

    async function runSearch(q) {
      const my = ++seq; state.search = { q, busy: q.length >= 2, events: [] }; drawPanel();
      if (q.length < 2) return;
      try {
        const j = await getJSON(hubUrl(ctx.cfg, 'search', { q }), { timeout: 20_000 });
        if (j.error) throw new Error(j.error);
        if (my !== seq || state.search?.q !== q) return;
        state.search = { q, events: j.events || [] };
      } catch { if (my !== seq) return; state.search = { q, error: true, events: [] }; }
      const p = el.querySelector('[data-panel]'); if (p) p.innerHTML = renderSearch(state.search);
    }
    const clearSearch = () => { clearTimeout(timer); state.search = null; seq++; const i = el.querySelector('.sin'); if (i) { i.value = ''; i.blur(); } ctx.sheetOpen = false; draw(); };

    const src = makeSource({ id: 'calendar', interval: 5 * 60_000, cache, fetchFn: async () => { const j = await getJSON(hubUrl(ctx.cfg, 'calendar'), { timeout: 20_000 }); if (j.error) throw new Error(j.error); return j; }, onData: (d) => { data = d; draw(); } });

    el.addEventListener('input', (ev) => {
      if (!ev.target.classList?.contains('sin')) return;
      const q = ev.target.value.trim(); clearTimeout(timer);
      const sx = el.querySelector('.sbox'); if (sx) { const b = sx.querySelector('[data-sx]'); if (q && !b) sx.insertAdjacentHTML('beforeend', '<button class="sx" data-sx aria-label="Clear search">×</button>'); if (!q && b) b.remove(); }
      if (!q) { state.search = null; seq++; const p = el.querySelector('[data-panel]'); if (p) { state.events = merged(); p.innerHTML = ''; } return; }
      state.search = { q, busy: false, events: [] }; drawPanel();
      timer = setTimeout(() => runSearch(q), 400);
    });
    el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.classList?.contains('sin')) { clearTimeout(timer); runSearch(ev.target.value.trim()); ev.target.blur(); } });
    el.addEventListener('focusin', (ev) => { if (ev.target.classList?.contains('sin')) ctx.sheetOpen = true; });
    el.addEventListener('focusout', (ev) => { if (ev.target.classList?.contains('sin')) { ctx.sheetOpen = false; if (dirty) setTimeout(draw, 0); } });

    // Redrawing swaps the buttons under the finger, so one tap can arrive twice (pointerup + synthesised click) on a new element: guard by control, not element.
    let lastKey = '', lastAt = 0;
    const repeat = (k, ms) => { const n = Date.now(); if (k === lastKey && n - lastAt < ms) return true; lastKey = k; lastAt = n; return false; };
    onTap(el, async (ev) => {
      const t = ev.target;
      const chip = t.closest('[data-chip]'), day = t.closest('[data-day]'), act = t.closest('[data-act]'), nav = t.closest('[data-nav]'), hit = t.closest('[data-hit]');
      if (t.closest('[data-new]')) { ctx.openAddEvent?.(); return; }
      if (t.closest('.sbox') && !t.closest('[data-sx]')) { el.querySelector('.sin')?.focus(); return; }
      if (nav) { if (repeat('nav', 450)) return; go(shiftMonth(state.view || todayISO(), +nav.dataset.nav)); return; }
      if (t.closest('[data-today]')) { if (repeat('today', 450)) return; go(null); state.view = null; draw(); return; }
      if (t.closest('[data-sx]')) { clearSearch(); return; }
      if (hit) { const iso = hit.dataset.hit; clearTimeout(timer); state.search = null; seq++; state.view = iso.slice(0, 8) + '01'; state.sel = iso; ctx.sheetOpen = false; draw(); loadView(); return; }
      if (chip) { if (repeat('chip' + chip.dataset.chip, 450)) return; const p = chip.dataset.chip; state.filter.has(p) ? state.filter.delete(p) : state.filter.add(p); draw(); return; }
      if (act) {
        const card = act.closest('.rv'); const id = card.dataset.id; const btns = card.querySelectorAll('button'); btns.forEach((b) => { b.disabled = true; });
        try {
          const r = await fetch(ctx.cfg.api, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ key: ctx.cfg.key, action: act.dataset.act, id }) });
          const j = await r.json(); if (j.error) throw new Error(j.error);
          data = { ...data, events: data.events.filter((e) => e.id !== id) }; state.review = 0; extra.clear(); draw(); refresh();
        } catch { btns.forEach((b) => { b.disabled = false; }); act.textContent = 'Retry'; }
        return;
      }
      if (t.closest('.rv-n')) { return; }
      if (day) { state.sel = day.dataset.day; draw(); }
    });
    return { el, onShow() { state.sel = null; state.view = null; state.search = null; clearTimeout(timer); draw(); }, onHide() { ctx.sheetOpen = false; }, tick: (n) => configured && src.tick(n), isStale: () => configured && !!data && src.sched.isStale(Date.now()) };
  },
};
