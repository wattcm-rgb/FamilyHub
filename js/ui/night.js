import * as cache from '../core/cache.js';
import { addDaysISO } from '../core/clock.js';
import { eventsByDay } from '../logic/calendar.js';
import { ui } from './icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/** Night screen: dim clock, date + temperature, tomorrow's first event. */
export function renderNight(clock, hhmm) {
  const now = clock.now(), t = clock.today();
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London' });
  const wx = cache.load('weather')?.data;
  const temp = wx?.current ? ` · ${Math.round(wx.current.temperature_2m)}°` : '';
  const evs = eventsByDay(cache.load('calendar')?.data?.events || [])[addDaysISO(t.iso, 1)] || [];
  const first = evs.find((e) => e.cal !== 'suggested');
  const ev = first ? `<div class="n-ev">${ui('bell', 22)}<span>Tomorrow ${first.time ? first.time + ' · ' : ''}${esc(first.title)}</span></div>` : '';
  return `<div class="n-clock">${hhmm}</div><div class="n-line">${date}${temp}</div>${ev}<div class="n-foot">TAP TO WAKE · SCREEN DIMS UNTIL 06:30</div>`;
}
