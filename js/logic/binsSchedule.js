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

const NAMES = { food: 'Food waste', grey: 'Grey bin', blue: 'Blue bin', orange: 'Orange bin', green: 'Green bin' };
export function binName(key) { return NAMES[key] || key[0].toUpperCase() + key.slice(1); }
