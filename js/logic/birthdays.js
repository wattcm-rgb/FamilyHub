// Next-birthday countdown. Dates come from the hub (Apps Script property), never from this repo.
const utc = (iso) => Date.UTC(...iso.split('-').map((n, i) => (i === 1 ? n - 1 : +n)));
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Month-day "MM-DD" as an ISO date in year y (29 Feb falls back to 28 Feb in non-leap years). */
function inYear(md, y) {
  if (md === '02-29' && !leap(y)) return `${y}-02-28`;
  return `${y}-${md}`;
}

/** list: [{ name, md: 'MM-DD' }]. Returns { names, md, days } for the soonest (days 0 = today) or null. */
export function nextBirthday(list, todayISO) {
  const y = +todayISO.slice(0, 4);
  let best = null;
  for (const b of list || []) {
    if (!/^\d{2}-\d{2}$/.test(b?.md || '')) continue;
    let date = inYear(b.md, y);
    if (date < todayISO) date = inYear(b.md, y + 1);
    const days = Math.round((utc(date) - utc(todayISO)) / 86400000);
    if (!best || days < best.days) best = { names: [b.name], md: b.md, days };
    else if (days === best.days) best.names.push(b.name);
  }
  return best;
}
export const joinNames = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1]);
