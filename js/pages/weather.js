import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON } from '../core/api.js';
import { buildPeriods, advice } from '../logic/weatherPeriods.js';
import { conditionFromCode, NAMES } from '../logic/weatherCodes.js';
import { icon } from '../ui/icons.js';

export const LAT = 55.9248, LON = -4.1719;
export const WEATHER_URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
  '&current=temperature_2m,apparent_temperature,weather_code,is_day' +
  '&hourly=weather_code,precipitation_probability,is_day' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max' +
  '&timezone=Europe%2FLondon&forecast_days=2&timeformat=unixtime&wind_speed_unit=kmh';

export function viewModel(d, clock) {
  const t = clock.today();
  const periods = buildPeriods(d.hourly, t.iso, t.hour);
  const dayOfYear = Math.floor(Date.UTC(t.year, t.month - 1, t.day) / 86400000);
  const min = d.daily.temperature_2m_min[0], max = d.daily.temperature_2m_max[0];
  const adv = advice({ periods, minTemp: min, maxTemp: max, maxWind: d.daily.wind_speed_10m_max[0] }, dayOfYear);
  return { periods, min, max, adv, cur: d.current, cond: conditionFromCode(d.current.weather_code) };
}

export function renderWeather(d, clock) {
  const v = viewModel(d, clock);
  const cols = v.periods.map((p) => p.cond
    ? `<div class="wp ${p.past ? 'past' : ''}"><div class="wp-name">${p.key}</div>${icon(p.cond, p.isDay)}<div class="wp-cond">${NAMES[p.cond]}</div><div class="wp-rain">${p.precip}% rain</div></div>`
    : `<div class="wp past"><div class="wp-name">${p.key}</div><div class="wp-cond">—</div></div>`).join('');
  return `<div class="w-top"><div class="w-now">${icon(v.cond, !!v.cur.is_day)}<div><div class="w-temp">${Math.round(v.cur.temperature_2m)}°</div><div class="w-feels">Feels ${Math.round(v.cur.apparent_temperature)}° · ${NAMES[v.cond]}</div></div></div>
  <div class="w-advice"><div class="w-phrase">${v.adv.text}</div><div class="w-range">H ${Math.round(v.max)}° &nbsp; L ${Math.round(v.min)}°</div></div></div><div class="w-periods">${cols}</div>`;
}

export default {
  id: 'weather', tab: 'Weather', title: 'Weather',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page';
    el.innerHTML = '<div class="empty">Loading…</div>';
    let data = null;
    const draw = () => { if (data) el.innerHTML = renderWeather(data, ctx.clock); };
    const src = makeSource({ id: 'weather', interval: 15 * 60_000, cache, fetchFn: () => getJSON(WEATHER_URL), onData: (d) => { data = d; draw(); } });
    return { el, onShow: draw, onHide() {}, tick: (n) => src.tick(n), isStale: () => !!data && src.sched.isStale(Date.now()) };
  },
};
