import { addDaysISO } from '../core/clock.js';
export const SEASON_DAYS = 101;
const utc = (iso) => Date.UTC(...iso.split('-').map((n, i) => (i === 1 ? n - 1 : +n)));

/** Whole days until 25 December of this year (negative after). */
export function sleepsUntil(todayISO) {
  const y = +todayISO.slice(0, 4);
  return Math.round((utc(`${y}-12-25`) - utc(todayISO)) / 86400000);
}
export const inSeason = (sleeps) => sleeps >= -1 && sleeps <= SEASON_DAYS;
export const isFactDay = (s) => s % 4 === 2;
export const factIndex = (s) => (s - 2) / 4;
export const jokeIndex = (s) => (s - 1) - Math.floor((s + 1) / 4);

export function entryFor(sleeps, data) {
  if (sleeps === 0) return { kind: 'special', text: 'Merry Christmas!' };
  if (sleeps < 0) return { kind: 'special', text: 'Happy Boxing Day!' };
  if (sleeps > SEASON_DAYS) return null;
  if (isFactDay(sleeps)) return { kind: 'fact', text: data.facts[factIndex(sleeps)] };
  const j = data.jokes[jokeIndex(sleeps)];
  return { kind: 'joke', text: j.setup, punchline: j.punchline };
}
export { addDaysISO };
