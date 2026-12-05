import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON, hubUrl } from '../core/api.js';
import { eventsByDay, monthGrid, monthTitle, personColour, splitSuggested } from '../logic/calendar.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MAX_CHIPS = 3;

export function renderMonth(events, todayISO) {
  const { family, suggested } = splitSuggested(events);
  const byDay = eventsByDay(events); // suggested shown dashed in the grid too
  const cur = todayISO.slice(0, 7);
  const head = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-dow">${d}</div>`).join('');
  const weeks = monthGrid(todayISO);
  const cells = weeks.flat().map((iso) => {
    const evs = byDay[iso] || [];
    const chips = evs.slice(0, MAX_CHIPS).map((e) => `<div class="chip ${e.cal === 'suggested' ? 'sug' : ''}" style="--c:${personColour(e.person)}">${e.time ? `<b>${e.time}</b> ` : ''}${esc(e.title)}</div>`).join('');
    const more = evs.length > MAX_CHIPS ? `<div class="more">+${evs.length - MAX_CHIPS} more</div>` : '';
    return `<div class="cal-day ${iso.slice(0, 7) !== cur ? 'other' : ''} ${iso === todayISO ? 'today' : ''}"><div class="dn">${+iso.slice(8)}</div>${chips}${more}</div>`;
  }).join('');
  const badge = suggested.length ? `<button class="sug-btn" data-open>${suggested.length} to review</button>` : '';
  return `<div class="cal-top"><div class="cal-title">${monthTitle(todayISO)}</div>${badge}</div><div class="cal-grid" style="grid-template-rows:26px repeat(${weeks.length},minmax(0,1fr))">${head}${cells}</div>`;
}

export function renderSuggested(suggested) {
  const rows = suggested.map((e) => `<div class="sug-row" data-id="${esc(e.id)}"><span class="dot" style="background:${personColour(e.person)}"></span><div class="sug-t"><b>${esc(e.title)}</b><span>${esc(e.person || 'Family')} · ${esc(e.start.slice(0, 10))}${e.allDay ? '' : ' ' + e.start.slice(11, 16)}</span></div><button data-act="decline">Dismiss</button><button class="ok" data-act="approve">Add</button></div>`).join('');
  return `<div class="sug-panel"><div class="sug-head"><b>Suggested events</b><button data-close>Close</button></div>${rows || '<div class="empty">All done</div>'}</div>`;
}

export default {
  id: 'calendar', tab: 'Calendar', title: 'Calendar',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page';
    let data = null, open = false;
    const configured = ctx.cfg.api && ctx.cfg.key;
    el.innerHTML = `<div class="empty">${configured ? 'Loading…' : 'Add #key=…&api=… to the start URL'}</div>`;
    const draw = () => {
      if (!data) return;
      el.innerHTML = renderMonth(data.events, ctx.clock.today().iso) + (open ? renderSuggested(splitSuggested(data.events).suggested) : '');
    };
    const refresh = () => src.sched.lastAttempt = 0;
    const src = makeSource({ id: 'calendar', interval: 5 * 60_000, cache, fetchFn: async () => { const j = await getJSON(hubUrl(ctx.cfg, 'calendar'), { timeout: 20_000 }); if (j.error) throw new Error(j.error); return j; }, onData: (d) => { data = d; draw(); } });
    el.addEventListener('click', async (ev) => {
      const t = ev.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-open')) { open = true; draw(); }
      else if (t.hasAttribute('data-close')) { open = false; draw(); }
      else if (t.dataset.act) {
        const id = t.closest('.sug-row').dataset.id; t.disabled = true;
        try {
          const r = await fetch(ctx.cfg.api, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ key: ctx.cfg.key, action: t.dataset.act, id }) });
          const j = await r.json(); if (j.error) throw new Error(j.error);
          data = { ...data, events: data.events.filter((e) => e.id !== id) }; refresh(); draw();
        } catch { t.disabled = false; t.textContent = 'Retry'; }
      }
    });
    return { el, onShow: draw, onHide() { open = false; }, tick: (n) => configured && src.tick(n), isStale: () => configured && !!data && src.sched.isStale(Date.now()) };
  },
};
