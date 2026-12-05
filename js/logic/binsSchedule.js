// Next bin collection: earliest date >= today; same-date entries are grouped.
export function nextCollection(collections, todayISO) {
  let best = null;
  for (const c of collections || []) {
    if (c.date < todayISO) continue; // ISO strings compare lexicographically
    if (!best || c.date < best) best = c.date;
  }
  if (!best) return null;
  return { date: best, bins: collections.filter((c) => c.date === best).map((c) => c.bin) };
}

function dayDiff(a, b) {
  const t = (s) => Date.UTC(...s.split('-').map((n, i) => (i === 1 ? n - 1 : +n)));
  return Math.round((t(b) - t(a)) / 86400000);
}

export function whenLabel(dateISO, todayISO) {
  const d = dayDiff(todayISO, dateISO);
  if (d === 0) return 'TODAY';
  if (d === 1) return 'TOMORROW';
  return null;
}

export function prettyDate(dateISO) {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export function daysAway(dateISO, todayISO) { return dayDiff(todayISO, dateISO); }

const NAMES = { grey: 'General', green: 'Garden', blue: 'Paper', orange: 'Other Recycling', food: 'Food Waste' };
export function binName(key) { return NAMES[key] || key[0].toUpperCase() + key.slice(1); }

/** "Paper, Other Recycling and Food Waste" */
export function joinNames(keys) {
  const n = keys.map(binName);
  return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
}
/** Weekday name of the evening before a collection ("Tuesday"). */
export function nightBefore(dateISO) {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
}
export function dayName(dateISO) {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
}
export function dayMonth(dateISO) {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}
export function shortDate(dateISO) {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}
/** The next `n` collection groups on or after the day after `afterISO`. */
export function upcoming(collections, afterISO, n = 4) {
  const dates = [...new Set((collections || []).map((c) => c.date).filter((d) => d > afterISO))].sort().slice(0, n);
  return dates.map((date) => ({ date, bins: collections.filter((c) => c.date === date).map((c) => c.bin) }));
}
