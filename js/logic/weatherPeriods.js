import { londonParts, addDaysISO } from '../core/clock.js';
import { conditionFromCode, severity, CONDITIONS } from './weatherCodes.js';

const DEFS = [
  { key: 'Morning', from: 6, to: 12, pastAt: 12 },
  { key: 'Afternoon', from: 12, to: 18, pastAt: 18 },
  { key: 'Evening', from: 18, to: 22, pastAt: 22 },
  { key: 'Night', from: 22, to: 6, pastAt: Infinity },
];

/** Flatten Open-Meteo hourly (unixtime) into london-local rows. */
export function hourlyRows(h) {
  return h.time.map((t, i) => {
    const p = londonParts(new Date(t * 1000));
    return { iso: p.iso, hour: p.hour, code: h.weather_code[i], pp: h.precipitation_probability?.[i] ?? 0, isDay: !!h.is_day?.[i] };
  });
}

export function buildPeriods(hourly, todayISO, nowHour) {
  const rows = hourlyRows(hourly);
  const tomorrow = addDaysISO(todayISO, 1);
  const inRange = (r, iso, a, b) => r.iso === iso && r.hour >= a && r.hour < b;
  return DEFS.map((d) => {
    let sel;
    if (d.key !== 'Night') sel = rows.filter((r) => inRange(r, todayISO, d.from, d.to));
    else if (nowHour < 6) sel = rows.filter((r) => inRange(r, todayISO, 0, 6));
    else sel = rows.filter((r) => inRange(r, todayISO, 22, 24) || inRange(r, tomorrow, 0, 6));
    let cond = null, pp = 0;
    for (const r of sel) {
      const c = conditionFromCode(r.code);
      if (cond === null || severity(c) > severity(cond)) cond = c;
      pp = Math.max(pp, r.pp);
    }
    return { key: d.key, cond, precip: pp, isDay: d.key !== 'Night' && d.key !== 'Evening' ? true : d.key === 'Evening' ? sel.some((r) => r.isDay) : false, past: nowHour >= d.pastAt, empty: !sel.length };
  });
}

const POOLS = {
  gloves: ['Wear gloves!', 'Baltic out there', 'Scrape the car!'],
  windy: ['Hold onto your hat!', 'Blowy one today'],
  rain: ['Take a brolly!', 'Pure dreich today', 'Brolly weather'],
  fog: ['Careful on the roads', 'Bit murky out'],
  showers: ['Brolly just in case', 'On and off today'],
  sunny: ['Sunnies on!', 'Taps aff', 'Get outside!'],
  hot: ['Suncream weather'],
  neutral: ['Grand day for it', 'Nothing to report'],
};

/** Priority: cold > windy > rain > fog > showers > sunny > hot > neutral. `seed` picks phrase deterministically. */
export function advice({ periods, minTemp, maxTemp, maxWind }, seed = 0) {
  const conds = periods.filter((p) => p.cond).map((p) => p.cond);
  const has = (...l) => conds.some((c) => l.includes(c));
  let key = 'neutral';
  if (has('Snow', 'Sleet', 'Hail') || minTemp <= 4) key = 'gloves';
  else if (maxWind >= 35) key = 'windy';
  else if (has('Rain', 'Thunder')) key = 'rain';
  else if (has('Fog')) key = 'fog';
  else if (has('Showers')) key = 'showers';
  else if (periods.filter((p) => p.key !== 'Night' && p.cond).every((p) => p.cond === 'Clear') && conds.length) key = 'sunny';
  else if (maxTemp >= 22) key = 'hot';
  const pool = POOLS[key];
  return { key, text: pool[Math.abs(seed) % pool.length] };
}
export { CONDITIONS };
