import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON } from '../core/api.js';
import { buildPeriods, advice } from '../logic/weatherPeriods.js';
import { conditionFromCode, NAMES } from '../logic/weatherCodes.js';
import { icon } from '../ui/icons.js';
import { nextHours, chartLayout } from '../logic/weatherChart.js';
import { hhmm } from '../core/clock.js';

export const LAT = 55.9248, LON = -4.1719;
export const WEATHER_URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
  '&current=temperature_2m,apparent_temperature,weather_code,is_day' +
  '&hourly=weather_code,precipitation_probability,is_day,temperature_2m' +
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

const PERIOD_KEY = (h) => (h >= 6 && h < 12 ? 'Morning' : h >= 12 && h < 18 ? 'Afternoon' : h >= 18 && h < 22 ? 'Evening' : 'Night');

export function renderChart(hourly, nowMs) {
  const L = chartLayout(nextHours(hourly, nowMs), { tempTop: 56, tempBottom: 170, rainMax: 120, base: 252 });
  if (!L.length) return '';
  const bars = L.map((l) => l.rainH > 0.5 ? `<rect x="${(l.x - 9).toFixed(1)}" y="${(l.base - l.rainH).toFixed(1)}" width="18" height="${l.rainH.toFixed(1)}" rx="5" fill="#64B5FF" opacity="${(0.25 + l.p.precip / 200).toFixed(2)}"/>` : '').join('');
  const pts = L.filter((l) => l.y != null);
  const line = pts.length > 1 ? `<polyline points="${pts.map((l) => `${l.x.toFixed(1)},${l.y.toFixed(1)}`).join(' ')}" fill="none" stroke="#FFC46B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  const dots = pts.map((l, i) => `<circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="4" fill="#FFC46B"/>${i % 2 === 0 ? `<text x="${l.x.toFixed(1)}" y="${(l.y - 14).toFixed(1)}" text-anchor="middle" fill="#F5F5F7" font-size="15" font-weight="600">${Math.round(l.p.temp)}°</text>` : ''}`).join('');
  const labels = L.map((l, i) => `<text x="${l.x.toFixed(1)}" y="290" text-anchor="middle" fill="${i === 0 ? '#F5F5F7' : '#8E8E93'}" font-size="13" font-weight="${i === 0 ? 600 : 500}">${i === 0 ? 'Now' : hhmm(new Date(l.p.t)).slice(0, 2)}</text>`).join('');
  return `<svg viewBox="0 0 648 300" class="w-chart">${bars}${line}${dots}${labels}</svg>`;
}

export function renderWeather(d, clock) {
  const v = viewModel(d, clock), t = clock.today(), now = clock.now();
  const curKey = PERIOD_KEY(t.hour);
  const cols = v.periods.map((p) => {
    const cur = p.key === curKey && !p.past;
    const body = p.cond
      ? `${icon(p.cond, p.isDay)}<div class="wp-cond">${NAMES[p.cond]}</div><div class="wp-rain">${p.precip}% rain</div>`
      : '<div class="wp-cond">—</div>';
    return `<div class="wp${p.past ? ' past' : ''}${cur ? ' cur' : ''}"><div class="wp-name">${p.key}${cur ? '<i>NOW</i>' : ''}</div>${body}</div>`;
  }).join('');
  const tomorrowCode = d.daily.weather_code?.[1];
  const tmax = d.daily.temperature_2m_max?.[1], tmin = d.daily.temperature_2m_min?.[1];
  const tcond = tomorrowCode == null ? null : conditionFromCode(tomorrowCode);
  const wd = new Date(now.getTime() + 86400000).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Europe/London' });
  const tom = `<div class="wp tom"><div class="wp-name">${wd}</div>${tcond ? `${icon(tcond, true)}<div class="wp-cond">${NAMES[tcond]}</div><div class="wp-rain" style="color:var(--text-2)">${tmax != null ? Math.round(tmax) + '°' : ''} / ${tmin != null ? Math.round(tmin) + '°' : ''}</div>` : '<div class="wp-cond">—</div>'}</div>`;
  const wind = Math.round(d.daily.wind_speed_10m_max?.[0] ?? 0);
  return `<div class="pg w-pg"><div class="w-top"><div class="w-left"><div class="label">Lenzie · Now</div><div class="w-nowrow"><div class="w-temp">${Math.round(v.cur.temperature_2m)}°</div>${icon(v.cond, !!v.cur.is_day)}</div><div class="w-cond">${NAMES[v.cond]}</div><div class="w-meta">Feels like ${Math.round(v.cur.apparent_temperature)}° · H ${Math.round(v.max)}° · L ${Math.round(v.min)}° · Wind ${wind} km/h</div><div class="w-adv">${v.adv.text}</div></div><div class="card w-chartcard"><div class="label">Next 12 hours</div>${renderChart(d.hourly, now.getTime())}</div></div><div class="w-periods">${cols}${tom}</div></div>`;
}

export default {
  id: 'weather', tab: 'Weather', title: 'Weather',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page'; el.style.setProperty('--glow', 'rgba(100,181,255,.12)');
    el.innerHTML = '<div class="empty">Loading…</div>';
    let data = null;
    const draw = () => { if (data) el.innerHTML = renderWeather(data, ctx.clock); };
    const src = makeSource({ id: 'weather', interval: 15 * 60_000, cache, fetchFn: () => getJSON(WEATHER_URL), onData: (d) => { data = d; draw(); } });
    return { el, onShow: draw, onHide() {}, tick: (n) => src.tick(n), isStale: () => !!data && src.sched.isStale(Date.now()) };
  },
};
