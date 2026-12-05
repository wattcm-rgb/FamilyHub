import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON, hubUrl } from '../core/api.js';
import { eventsByDay, monthGrid, personColour, splitSuggested } from '../logic/calendar.js';
import { PEOPLE_ORDER } from '../logic/addEvent.js';
import { esc, tint, onTap } from '../ui/util.js';
import { ui } from '../ui/icons.js';

const MAX_PILLS = 2;
const dayOf = (s) => s.slice(0, 10);
const longDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); };
const monthName = (iso) => { const [y, m] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }); };

const matches = (e, filter) => !filter || !filter.size || filter.has(e.person || 'Family');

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
  const filter = state.filter, sel = state.sel || todayISO;
  const shown = (events || []).filter((e) => matches(e, filter));
  const byDay = eventsByDay(shown);
  const cur = todayISO.slice(0, 7);
  const weeks = monthGrid(todayISO);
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

function dayCard(events, iso, todayISO, filter) {
  const evs = (eventsByDay((events || []).filter((e) => e.cal !== 'suggested' && matches(e, filter)))[iso] || []).slice(0, 5);
  const rows = evs.map((e) => { const c = personColour(e.person); return `<div class="dc-row"><i style="background:${c}"></i><div><b>${esc(e.title)}</b><span>${e.allDay ? 'All day' : e.time}${e.person ? ' · ' + esc(e.person) : ''}${e.location ? ' · ' + esc(e.location) : ''}</span></div></div>`; }).join('') || '<div class="dc-none">Nothing planned</div>';
  return `<div class="card dc"><div class="label">${iso === todayISO ? 'Today' : 'Selected'}</div><div class="dc-d">${longDay(iso)}</div>${rows}</div>`;
}

export function renderCalendar(data, state, todayISO) {
  const events = data?.events || [];
  const { suggested } = splitSuggested(events);
  const chips = PEOPLE_ORDER.map((p) => { const on = state.filter?.has(p); const c = personColour(p); return `<button class="chp${on ? ' on' : ''}" data-chip="${p}" style="${on ? `background:${tint(c, 0.22)};border-color:${c}` : ''}"><i style="background:${c}"></i>${p}</button>`; }).join('');
  return `<div class="pg c-pg"><div class="c-head"><div class="c-title"><b>${monthName(todayISO)}</b><span>${todayISO.slice(0, 4)}</span></div><div class="c-chips">${chips}</div></div><div class="c-body"><div class="c-main">${renderMonth(events, todayISO, state)}</div><div class="c-side"><button class="new-btn" data-new>${ui('plus', 22)}<span>New event</span></button>${dayCard(events, state.sel || todayISO, todayISO, state.filter)}${renderSuggested(suggested, state.review || 0)}</div></div></div>`;
}

export default {
  id: 'calendar', tab: 'Calendar', title: 'Calendar',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page'; el.style.setProperty('--glow', 'rgba(255,55,95,.07)');
    let data = null;
    const state = { sel: null, filter: new Set(), review: 0 };
    const configured = ctx.cfg.api && ctx.cfg.key;
    el.innerHTML = `<div class="empty">${configured ? 'Loading…' : 'Add #key=…&api=… to the start URL'}</div>`;
    const draw = () => { if (data) el.innerHTML = renderCalendar(data, state, ctx.clock.today().iso); };
    const refresh = () => { src.sched.lastAttempt = 0; src.tick(Date.now()); };
    ctx.refreshCalendar = refresh;
    const src = makeSource({ id: 'calendar', interval: 5 * 60_000, cache, fetchFn: async () => { const j = await getJSON(hubUrl(ctx.cfg, 'calendar'), { timeout: 20_000 }); if (j.error) throw new Error(j.error); return j; }, onData: (d) => { data = d; draw(); } });
    onTap(el, async (ev) => {
      const t = ev.target;
      const chip = t.closest('[data-chip]'), day = t.closest('[data-day]'), act = t.closest('[data-act]');
      if (t.closest('[data-new]')) { ctx.openAddEvent?.(); return; }
      if (chip) { const p = chip.dataset.chip; state.filter.has(p) ? state.filter.delete(p) : state.filter.add(p); draw(); return; }
      if (act) {
        const card = act.closest('.rv'); const id = card.dataset.id; const btns = card.querySelectorAll('button'); btns.forEach((b) => { b.disabled = true; });
        try {
          const r = await fetch(ctx.cfg.api, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ key: ctx.cfg.key, action: act.dataset.act, id }) });
          const j = await r.json(); if (j.error) throw new Error(j.error);
          data = { ...data, events: data.events.filter((e) => e.id !== id) }; state.review = 0; draw(); refresh();
        } catch { btns.forEach((b) => { b.disabled = false; }); act.textContent = 'Retry'; }
        return;
      }
      if (t.closest('.rv-n')) { return; }
      if (day) { state.sel = day.dataset.day; draw(); }
    });
    return { el, onShow() { state.sel = null; draw(); }, onHide() {}, tick: (n) => configured && src.tick(n), isStale: () => configured && !!data && src.sched.isStale(Date.now()) };
  },
};
