import * as cache from '../core/cache.js';
import { addDaysISO, hhmm } from '../core/clock.js';
import { eventsByDay, personColour } from '../logic/calendar.js';
import { nextCollection, whenLabel, prettyDate, binName } from '../logic/binsSchedule.js';
import { viewModel } from './weather.js';
import { NAMES } from '../logic/weatherCodes.js';
import { icon } from '../ui/icons.js';
import { binIcon } from './bins.js';

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function dayList(label, iso, byDay) {
  const evs = byDay[iso] || [];
  const rows = evs.length
    ? evs.slice(0, 5).map((e) => `<div class="h-ev" style="--c:${personColour(e.person)}"><span class="h-t">${e.time || 'All day'}</span><span>${esc(e.title)}</span>${e.cal === 'suggested' ? '<em>?</em>' : ''}</div>`).join('')
    : '<div class="h-none">Nothing planned</div>';
  return `<div class="h-day"><div class="h-dayname">${label}</div>${rows}</div>`;
}

export function renderHome({ clock, weather, bins, calendar }) {
  const t = clock.today(), now = clock.now();
  const dateStr = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London' });
  let wx = '<div class="h-dim">Weather loading…</div>';
  if (weather) { const v = viewModel(weather, clock); wx = `<div class="h-wx" data-go="weather">${icon(v.cond, !!v.cur.is_day)}<div><b>${Math.round(v.cur.temperature_2m)}°</b><span>${NAMES[v.cond]}</span></div></div><div class="h-adv" data-go="weather">${v.adv.text}</div>`; }
  let bn = '';
  const next = bins && nextCollection(bins.collections, t.iso);
  if (next) {
    const lab = whenLabel(next.date, t.iso) || prettyDate(next.date);
    bn = `<div data-go="bins" class="h-bins ${whenLabel(next.date, t.iso) ? 'soon' : ''}"><div class="h-bin-icons">${next.bins.map((b) => binIcon((bins.colours || {})[b] || '#888')).join('')}</div><div><b>${lab}</b><span>${next.bins.map(binName).join(' + ')}</span></div></div>`;
  }
  const byDay = eventsByDay(calendar?.events || []);
  const cal = calendar ? dayList('Today', t.iso, byDay) + dayList('Tomorrow', addDaysISO(t.iso, 1), byDay) : '<div class="h-dim">Calendar not connected yet</div>';
  return `<div class="h-wrap"><div class="h-left"><div class="h-clock">${hhmm(now)}</div><div class="h-date">${dateStr}</div>${wx}${bn}</div><div class="h-right" data-go="calendar">${cal}</div></div>`;
}

export default {
  id: 'home', tab: 'Home', title: 'Home',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page';
    let lastKey = '';
    const draw = () => {
      const g = (k) => cache.load(k)?.data ?? null;
      const state = { clock: ctx.clock, weather: g('weather'), bins: g('bins'), calendar: g('calendar') };
      const html = renderHome(state);
      if (html !== lastKey) { el.innerHTML = html; lastKey = html; }
    };
    return { el, onShow: draw, onHide() {}, tick() { draw(); }, isStale: () => false };
  },
};
