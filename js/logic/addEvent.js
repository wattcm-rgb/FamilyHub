// Add-event form: day strip, time maths, validation and the POST payload.
import { addDaysISO } from '../core/clock.js';
export const PEOPLE_ORDER = ['Chris', 'Heather', 'Lily', 'Alexa', 'Violet', 'Family']; // calendar filter chips
export const WHO_ORDER = ['Chris', 'Heather', 'Lily', 'Alexa', 'Violet', 'Alexa & Violet', 'All children', 'Family']; // New event choices
export const DURATIONS = [{ min: 30, label: '30 min' }, { min: 60, label: '1 h' }, { min: 120, label: '2 h' }];

/** Next `n` days as [{ iso, label }]: "Today", "Tomorrow", then "Mon 8". */
export function nextDays(todayISO, n = 14) {
  return Array.from({ length: n }, (_, i) => {
    const iso = addDaysISO(todayISO, i);
    const [y, m, d] = iso.split('-').map(Number);
    const wd = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
    return { iso, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${wd} ${d}` };
  });
}

const toMin = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3, 5);
export function addMinutes(hm, min) {
  const t = toMin(hm) + min;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** form: { person, title, date, allDay, start, dur (minutes) | custom + end, location } -> { event } or { error } */
export function buildEvent(form) {
  const title = String(form.title || '').trim();
  if (!title) return { error: 'Add a title' };
  if (title.length > 60) return { error: 'Title is too long (60 characters max)' };
  const person = WHO_ORDER.includes(form.person) ? form.person : 'Family';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date || '')) return { error: 'Pick a date' };
  const location = String(form.location || '').trim().slice(0, 120);
  if (form.allDay) return { event: { person, title, date: form.date, start: null, end: null, allDay: true, location } };
  if (!/^\d{2}:\d{2}$/.test(form.start || '')) return { error: 'Pick a start time' };
  let end;
  if (form.custom) {
    if (!/^\d{2}:\d{2}$/.test(form.end || '')) return { error: 'Pick an end time' };
    end = form.end;
  } else {
    if (toMin(form.start) + form.dur >= 24 * 60) return { error: 'Event must finish before midnight' };
    end = addMinutes(form.start, form.dur);
  }
  if (toMin(end) <= toMin(form.start)) return { error: 'End must be after the start' };
  return { event: { person, title, date: form.date, start: form.start, end, allDay: false, location } };
}

export const createPayload = (key, event) => ({ key, action: 'create', event });
