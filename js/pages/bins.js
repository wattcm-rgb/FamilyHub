import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON } from '../core/api.js';
import { nextCollection, whenLabel, prettyDate, daysAway, binName } from '../logic/binsSchedule.js';

export const BINS_URL = 'https://raw.githubusercontent.com/wattcm-rgb/fridgedisplay/main/bins.json';
const FALLBACK = { grey: '#6B6B6B', blue: '#1E5FBF', orange: '#E8730C', food: '#8B5A2B', green: '#2E8B3D' };

export function binIcon(color) {
  return `<svg viewBox="0 0 100 130" class="bin"><rect x="14" y="26" width="72" height="98" rx="8" fill="${color}"/>
  <rect x="6" y="14" width="88" height="16" rx="6" fill="${color}" style="filter:brightness(1.25)"/>
  <rect x="38" y="6" width="24" height="10" rx="4" fill="${color}" style="filter:brightness(1.4)"/>
  <rect x="30" y="46" width="6" height="62" rx="3" fill="#fff" opacity=".18"/><rect x="47" y="46" width="6" height="62" rx="3" fill="#fff" opacity=".18"/><rect x="64" y="46" width="6" height="62" rx="3" fill="#fff" opacity=".18"/></svg>`;
}

export function renderBins(data, todayISO) {
  const next = data && nextCollection(data.collections, todayISO);
  if (!next) return '<div class="empty">No upcoming collections</div>';
  const colours = { ...FALLBACK, ...(data.colours || {}) };
  const label = whenLabel(next.date, todayISO);
  const n = daysAway(next.date, todayISO);
  const big = label || prettyDate(next.date);
  const sub = label ? prettyDate(next.date) : `in ${n} days`;
  const cards = next.bins.map((b) => `<div class="bin-card">${binIcon(colours[b] || '#888')}<div class="bin-name">${binName(b)}</div></div>`).join('');
  return `<div class="bins-wrap"><div class="bins-when ${label ? 'soon' : ''}">${big}</div><div class="bins-sub">${sub}</div><div class="bins-row">${cards}</div></div>`;
}

export default {
  id: 'bins', tab: 'Bins',
  title: 'Bins',
  create(ctx) {
    const el = document.createElement('section');
    el.className = 'page';
    el.innerHTML = '<div class="empty">Loading…</div>';
    let data = null;
    const draw = () => { if (data) el.innerHTML = renderBins(data, ctx.clock.today().iso); };
    const src = makeSource({
      id: 'bins', interval: 6 * 3600_000, cache,
      fetchFn: () => getJSON(BINS_URL),
      onData: (d) => { data = d; draw(); },
    });
    return { el, onShow: draw, onHide() {}, tick: (now) => src.tick(now), isStale: () => data && src.sched.isStale(Date.now()) && src.sched.everSucceeded() };
  },
};
