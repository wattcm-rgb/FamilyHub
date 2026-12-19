import * as cache from '../core/cache.js';
import { addDaysISO, hhmm } from '../core/clock.js';
import { eventsByDay, personColour, initials } from '../logic/calendar.js';
import { nextCollection, whenLabel, daysAway, dayName, joinNames, nightBefore } from '../logic/binsSchedule.js';
import { sleepsUntil, inSeason } from '../logic/christmas.js';
import { nextBirthday, joinNames as joinBn } from '../logic/birthdays.js';
import { viewModel } from './weather.js';
import { NAMES } from '../logic/weatherCodes.js';
import { icon, ui } from '../ui/icons.js';
import { binImg } from '../ui/bins.js';
import { esc, tint } from '../ui/util.js';

const greeting = (h) => (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
const mins = (hm) => (hm ? +hm.slice(0, 2) * 60 + +hm.slice(3, 5) : null);

function inLabel(diff) { return diff <= 0 ? 'NOW' : diff < 60 ? `IN ${diff} MIN` : `IN ${Math.floor(diff / 60)}H`; }

const dow = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
const dowShort = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }); };

/** Upcoming events for the next 7 days (today included); runs of the same all-day event on consecutive days merge into one row. */
export function weekItems(events, t, nowMin) {
  const by = eventsByDay(events);
  const items = [];
  for (let i = 0; i < 7; i++) {
    const iso = addDaysISO(t.iso, i);
    for (const e of by[iso] || []) {
      if (i === 0 && !e.allDay && e.end && e.end.slice(0, 10) === iso && mins(e.end.slice(11, 16)) <= nowMin) continue;
      const prev = items.find((x) => x.allDay && e.allDay && x.person === e.person && x.title === e.title && addDaysISO(x.last, 1) === iso);
      if (prev) { prev.last = iso; continue; }
      items.push({ ...e, first: iso, last: iso });
    }
  }
  return items;
}

function agendaBlock(t, nowMin, calendar) {
  if (!calendar) return '<div class="h-none">Calendar not connected yet</div>';
  const events = (calendar.events || []).filter((e) => e.cal !== 'suggested');
  const review = (calendar.events || []).filter((e) => e.cal === 'suggested').length;
  const items = weekItems(events, t, nowMin);
  const nextIdx = items.findIndex((e) => e.first === t.iso && !e.allDay && e.time && mins(e.time) >= nowMin);
  const MAX = 4;
  const rows = items.slice(0, MAX).map((e, i) => {
    const c = personColour(e.person), isNext = i === nextIdx;
    const day = e.first === t.iso ? 'Today' : e.first === addDaysISO(t.iso, 1) ? 'Tomorrow' : dow(e.first);
    const span = e.last !== e.first ? `${dowShort(e.first)} – ${dowShort(e.last)}` : day;
    const when = e.allDay ? span : `${day} · ${e.time}${e.end && e.end.slice(0, 10) === e.first ? ' – ' + e.end.slice(11, 16) : ''}`;
    return `<div class="ag-row${isNext ? ' next' : ''}" style="${isNext ? `background:${tint(c, 0.12)}` : ''}"><div class="av" style="background:${tint(c, 0.22)};color:${c}">${esc(initials(e.person))}</div><div class="ag-t"><b>${esc(e.title)}</b><span>${when}${e.location ? ' · ' + esc(e.location) : ''}</span></div>${isNext ? `<div class="ag-in" style="color:${c}">${inLabel(mins(e.time) - nowMin)}</div>` : ''}</div>`;
  }).join('') || '<div class="h-none">Nothing planned this week</div>';
  const more = items.length > MAX ? `<div class="ag-more">+${items.length - MAX} more this week</div>` : '';
  const sub = `${items.length} event${items.length === 1 ? '' : 's'}${review ? ` · ${review} to review` : ''}`;
  return `<div class="ag-head"><div class="ag-title">This week</div><div class="ag-sub">${sub}</div><button class="add-btn" data-add aria-label="Add event">${ui('plus', 24)}</button></div><div class="ag-rows">${rows}${more}</div>`;
}

function binsBlock(t, bins) {
  const next = bins && nextCollection(bins.collections, t.iso);
  if (!next) return '<div class="label">Bins</div><div class="h-none">No upcoming collections</div>';
  const soon = whenLabel(next.date, t.iso);
  const n = daysAway(next.date, t.iso);
  const day = soon === 'TODAY' ? 'Today' : soon === 'TOMORROW' ? 'Tomorrow' : dayName(next.date);
  const sub = soon === 'TODAY' ? 'Collection today' : soon === 'TOMORROW' ? 'Put them out tonight' : `In ${n} days · put out ${nightBefore(next.date)} night`;
  const imgs = next.bins.map((b) => binImg(b, 132)).join('');
  return `<div class="label">Bins</div><div class="hb-day${soon ? ' soon' : ''}">${day}</div><div class="hb-names">${joinNames(next.bins)}</div><div class="hb-sub">${sub}</div><div class="hb-imgs">${imgs}</div>`;
}

function overheadBlock(f) {
  const c = f?.closest;
  if (!c) return `<div class="oh-ico">${ui('plane', 30)}</div><div class="oh-t"><b>Quiet skies</b><span>No aircraft within 8 miles</span></div>`;
  const logo = c.logo ? `<img class="oh-logo" src="assets/logos/${c.icao}.svg" alt="">` : `<div class="oh-logo txt">${esc(c.icao || '?')}</div>`;
  const route = c.origin && c.dest ? `${esc(c.origin)} → ${esc(c.dest)}` : esc(c.callsign);
  const alt = c.altM == null ? '' : ` · ${Math.round(c.altM).toLocaleString('en-GB')} m`;
  const ph = c.phase ? ` · ${c.phase}` : '';
  return `${logo}<div class="oh-t"><b>${route}</b><span>${esc(c.callsign)}${alt}${ph}</span></div>`;
}

function countBlock(t, calendar) {
  const s = sleepsUntil(t.iso);
  if (inSeason(s)) {
    if (s === 0) return { cls: 'xmas', go: 'christmas', html: '<div class="cd-big txt">Merry Christmas!</div>' };
    if (s < 0) return { cls: 'xmas', go: 'christmas', html: '<div class="cd-big txt">Happy Boxing Day!</div>' };
    return { cls: 'xmas', go: 'christmas', html: `<div class="cd-num">${s}</div><div class="cd-l">${s === 1 ? 'sleep' : 'sleeps'} to Christmas</div>` };
  }
  const b = nextBirthday(calendar?.birthdays, t.iso);
  if (!b) return { cls: '', go: 'calendar', html: '<div class="cd-l">No birthdays set</div>' };
  const who = joinBn(b.names);
  if (b.days === 0) {
    const c = personColour(b.names[0]);
    return { cls: 'bday', go: 'calendar', style: `background:${tint(c, 0.14)};border-color:${tint(c, 0.4)}`, html: `<div class="cd-big txt" style="color:${c}">Happy birthday, ${esc(who)}!</div>` };
  }
  const pos = b.names.length > 1 ? `${who}’s birthdays` : `${who}’s birthday`;
  return { cls: 'bday', go: 'calendar', html: `<div class="cd-num">${b.days}</div><div class="cd-l">${b.days === 1 ? 'day' : 'days'} until ${esc(pos)}</div>` };
}

export function renderHome({ clock, weather, bins, calendar, flights }) {
  const t = clock.today(), now = clock.now(), nowMin = t.hour * 60 + t.minute;
  const dateStr = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London' });
  let wx = '<div class="h-none">Weather loading…</div>';
  if (weather) {
    const v = viewModel(weather, clock);
    wx = `<div class="hw-top">${icon(v.cond, !!v.cur.is_day)}<div class="hw-temp">${Math.round(v.cur.temperature_2m)}°</div><div class="hw-c"><b>${NAMES[v.cond]}</b><span>H ${Math.round(v.max)}° · L ${Math.round(v.min)}°</span></div></div><div class="hw-line"></div><div class="hw-adv">${v.adv.text}</div><div class="hw-stats"><div><span>Feels like</span><b>${Math.round(v.cur.apparent_temperature)}°</b></div><div><span>Rain</span><b>${Math.round(weather.daily.precipitation_probability_max[0])}%</b></div><div><span>Wind</span><b>${Math.round(weather.daily.wind_speed_10m_max[0])} km/h</b></div></div>`;
  }
  const cd = countBlock(t, calendar);
  return `<div class="h-grid">
  <div class="h-left"><div><div class="label">${greeting(t.hour)}</div><div class="h-clock">${hhmm(now)}</div><div class="h-date">${dateStr}</div></div><div class="card hw" data-go="weather">${wx}</div></div>
  <div class="card h-agenda" data-go="calendar">${agendaBlock(t, nowMin, calendar)}</div>
  <div class="card h-bins${whenLabel(nextCollection(bins?.collections, t.iso)?.date || '', t.iso) ? ' soon' : ''}" data-go="bins">${binsBlock(t, bins)}</div>
  <div class="h-stack"><div class="card h-oh" data-go="flights">${overheadBlock(flights)}</div><div class="card h-cd ${cd.cls}" data-go="${cd.go}" style="${cd.style || ''}">${cd.html}</div></div></div>`;
}

export default {
  id: 'home', tab: 'Home', title: 'Home',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page'; el.style.setProperty('--glow', 'rgba(255,196,107,.10)');
    let lastKey = '';
    const draw = () => {
      const g = (k) => cache.load(k)?.data ?? null;
      const html = renderHome({ clock: ctx.clock, weather: g('weather'), bins: g('bins'), calendar: g('calendar'), flights: g('flightsum') });
      if (html !== lastKey) { el.innerHTML = html; lastKey = html; }
    };
    el.addEventListener('click', (e) => { if (e.target.closest('[data-add]')) { e.stopPropagation(); ctx.openAddEvent?.(); } }, true);
    return { el, onShow: draw, onHide() {}, tick() { draw(); }, isStale: () => false };
  },
};
