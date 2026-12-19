import { addDaysISO } from '../core/clock.js';

export const PEOPLE = { Chris: '#0A84FF', Heather: '#40C8E0', Lily: '#BF5AF2', Alexa: '#FF375F', Violet: '#FF9F0A', 'Alexa & Violet': '#FF6B35', 'All children': '#30D158', Family: '#FFD60A' };
export const personColour = (p) => PEOPLE[p] || PEOPLE.Family;

/** Group categories: one event for several children, so it need not be entered once each. */
export const GROUPS = { 'Alexa & Violet': ['Alexa', 'Violet'], 'All children': ['Lily', 'Alexa', 'Violet'] };
const INITIALS = { 'Alexa & Violet': 'A&V', 'All children': 'All' };
export const initials = (p) => INITIALS[p] || (p || 'F')[0];
/** Does an event for `person` involve `who`? ("All children" involves Lily, Alexa and Violet.) */
export const involves = (person, who) => (person || 'Family') === who || (GROUPS[person] || []).includes(who);

const dayOf = (s) => s.slice(0, 10);
const timeOf = (s) => (s.length > 10 ? s.slice(11, 16) : null);

/** Map ISO day -> events touching that day (multi-day events repeat), sorted all-day first then by time. */
export function eventsByDay(events) {
  const map = {};
  for (const e of events || []) {
    const s = dayOf(e.start);
    let e2 = dayOf(e.end || e.start); if (e2 < s) e2 = s;
    for (let d = s, n = 0; d <= e2 && n < 62; d = addDaysISO(d, 1), n++) (map[d] ||= []).push({ ...e, time: e.allDay ? null : timeOf(e.start) });
  }
  for (const k of Object.keys(map)) map[k].sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title));
  return map;
}

/** Monday-first weeks (arrays of ISO days) covering the month of `todayISO`. */
export function monthGrid(todayISO) {
  const first = todayISO.slice(0, 8) + '01';
  const [y, m] = first.split('-').map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Mon=0
  const start = addDaysISO(first, -dow);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const total = Math.ceil((dow + last) / 7) * 7;
  const weeks = [];
  for (let i = 0; i < total; i += 7) weeks.push(Array.from({ length: 7 }, (_, k) => addDaysISO(start, i + k)));
  return weeks;
}

export function monthTitle(todayISO) {
  const [y, m] = todayISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export const splitSuggested = (events) => ({
  family: (events || []).filter((e) => e.cal !== 'suggested'),
  suggested: (events || []).filter((e) => e.cal === 'suggested').sort((a, b) => a.start.localeCompare(b.start)),
});

/** First-of-month ISO shifted by n months (n may be negative). */
export function shiftMonth(iso, n) {
  const [y, m] = iso.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 8) + '01';
}
