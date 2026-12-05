// Europe/London clock. ?date=YYYY-MM-DD (and optional &time=HH:MM) overrides for testing.
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function londonParts(date) {
  const p = {};
  for (const { type, value } of fmt.formatToParts(date)) p[type] = value;
  return {
    year: +p.year, month: +p.month, day: +p.day,
    hour: +p.hour, minute: +p.minute, second: +p.second,
    iso: `${p.year}-${p.month}-${p.day}`,
  };
}

let offsetMs = 0;
export function setOverride(dateStr, timeStr, real = new Date()) {
  if (!dateStr) { offsetMs = 0; return; }
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '').split(':').map(Number);
  const rp = londonParts(real);
  const target = Date.UTC(y, m - 1, d, isNaN(hh) ? rp.hour : hh, isNaN(mm) ? rp.minute : mm, rp.second);
  const realLocal = Date.UTC(rp.year, rp.month - 1, rp.day, rp.hour, rp.minute, rp.second);
  offsetMs = target - realLocal;
}
export function now() { return new Date(Date.now() + offsetMs); }
export function today() { return londonParts(now()); }
export function addDaysISO(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function hhmm(date = now()) {
  const p = londonParts(date);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}
/** Night window 22:00–06:30. */
export function isNight(date = now(), start = [22, 0], end = [6, 30]) {
  const p = londonParts(date), mins = p.hour * 60 + p.minute;
  const s = start[0] * 60 + start[1], e = end[0] * 60 + end[1];
  return s > e ? (mins >= s || mins < e) : (mins >= s && mins < e);
}
