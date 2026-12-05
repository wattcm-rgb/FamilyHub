import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON } from '../core/api.js';
import { nextCollection, whenLabel, daysAway, binName, dayName, dayMonth, nightBefore, shortDate, upcoming, joinNames } from '../logic/binsSchedule.js';
import { ui } from '../ui/icons.js';
import { binImg } from '../ui/bins.js';

export const BINS_URL = 'https://raw.githubusercontent.com/wattcm-rgb/fridgedisplay/main/bins.json';

export function renderBins(data, todayISO) {
  const next = data && nextCollection(data.collections, todayISO);
  if (!next) return '<div class="empty">No upcoming collections</div>';
  const when = whenLabel(next.date, todayISO);
  const n = daysAway(next.date, todayISO);
  const day = when === 'TODAY' ? 'Today' : when === 'TOMORROW' ? 'Tomorrow' : dayName(next.date);
  const sub = when === 'TODAY' ? dayMonth(next.date) : `${dayMonth(next.date)} · in ${n} days`;
  const pill = when === 'TODAY' ? 'Collection today' : when === 'TOMORROW' ? 'Put them out tonight' : `Out by ${nightBefore(next.date)} night`;
  const figs = next.bins.map((b) => `<div class="bf"><div class="bf-img">${binImg(b, 280)}</div><div class="bf-shadow"></div><div class="bf-name">${binName(b)}</div></div>`).join('');
  const later = upcoming(data.collections, next.date, 4).map((c) => `<div class="bc card"><div class="bc-imgs">${c.bins.map((b) => binImg(b, 62)).join('')}</div><div class="bc-d">${shortDate(c.date)}</div><div class="bc-n">${joinNames(c.bins)}</div></div>`).join('');
  return `<div class="pg b-pg"><div class="b-top"><div class="b-left"><div class="label">Next collection</div><div class="b-day${when ? ' soon' : ''}">${day}</div><div class="b-sub">${sub}</div><div class="b-pill">${ui('bell', 20)}<span>${pill}</span></div><div class="b-foot">Put bins out the evening before collection.</div></div><div class="b-figs">${figs}</div></div>${later ? `<div class="label b-cu">Coming up</div><div class="b-later">${later}</div>` : ''}</div>`;
}

export default {
  id: 'bins', tab: 'Bins', title: 'Bins',
  create(ctx) {
    const el = document.createElement('section');
    el.className = 'page'; el.style.setProperty('--glow', 'rgba(100,181,255,.11)');
    el.innerHTML = '<div class="empty">Loading…</div>';
    let data = null;
    const draw = () => { if (data) el.innerHTML = renderBins(data, ctx.clock.today().iso); };
    const src = makeSource({
      id: 'bins', interval: 6 * 3600_000, cache,
      fetchFn: () => getJSON(BINS_URL),
      onData: (d) => { data = d; draw(); },
    });
    return { el, onShow: draw, onHide() {}, tick: (now) => src.tick(now), isStale: () => !!data && src.sched.isStale(Date.now()) && src.sched.everSucceeded() };
  },
};
