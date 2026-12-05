import test from 'node:test'; import assert from 'node:assert/strict';
import { conditionFromCode, severity } from '../js/logic/weatherCodes.js';
import { buildPeriods, advice } from '../js/logic/weatherPeriods.js';
import { renderWeather } from '../js/pages/weather.js';
import * as clock from '../js/core/clock.js';
// Build 48 hourly rows from 2026-01-15 00:00 GMT (London = UTC in January)
const base = Date.UTC(2026, 0, 15) / 1000;
function hourly(fn) {
  const time = [], weather_code = [], precipitation_probability = [], is_day = [];
  for (let i = 0; i < 48; i++) { time.push(base + i * 3600); const h = i % 24; weather_code.push(fn(i)); precipitation_probability.push(h === 14 ? 70 : 10); is_day.push(h >= 8 && h < 16 ? 1 : 0); }
  return { time, weather_code, precipitation_probability, is_day };
}
test('wmo mapping', () => {
  assert.equal(conditionFromCode(0), 'Clear'); assert.equal(conditionFromCode(63), 'Rain'); assert.equal(conditionFromCode(96), 'Hail'); assert.equal(conditionFromCode(999), 'Cloudy');
  assert.ok(severity('Hail') > severity('Rain'));
});
test('periods: max severity, precip, past flags', () => {
  const p = buildPeriods(hourly((i) => (i === 14 ? 63 : 0)), '2026-01-15', 13);
  assert.equal(p[0].cond, 'Clear'); assert.equal(p[1].cond, 'Rain'); assert.equal(p[1].precip, 70);
  assert.ok(p[0].past); assert.ok(!p[1].past); assert.ok(!p[3].past);
});
test('night window flips by hour', () => {
  const h = hourly((i) => (i === 30 ? 71 : 0)); // 06:00 tomorrow -> not in night (ends 06:00 exclusive). use 30 = 06:00; so 29 = 05:00
  const h2 = hourly((i) => (i === 29 ? 71 : 0));
  assert.equal(buildPeriods(h2, '2026-01-15', 23)[3].cond, 'Snow');   // evening: 22-24 today + 0-6 tomorrow
  assert.equal(buildPeriods(h2, '2026-01-15', 3)[3].cond, 'Clear');   // small hours: today 0-6 only
  assert.equal(buildPeriods(h, '2026-01-15', 23)[3].cond, 'Clear');
});
test('advice priority', () => {
  const P = (c) => [{ key: 'Morning', cond: c }, { key: 'Afternoon', cond: c }, { key: 'Evening', cond: c }, { key: 'Night', cond: c }];
  assert.equal(advice({ periods: P('Clear'), minTemp: 2, maxTemp: 8, maxWind: 50 }).key, 'gloves');
  assert.equal(advice({ periods: P('Rain'), minTemp: 8, maxTemp: 12, maxWind: 40 }).key, 'windy');
  assert.equal(advice({ periods: P('Rain'), minTemp: 8, maxTemp: 12, maxWind: 10 }).key, 'rain');
  assert.equal(advice({ periods: P('Fog'), minTemp: 8, maxTemp: 12, maxWind: 10 }).key, 'fog');
  assert.equal(advice({ periods: P('Showers'), minTemp: 8, maxTemp: 12, maxWind: 10 }).key, 'showers');
  assert.equal(advice({ periods: P('Clear'), minTemp: 8, maxTemp: 12, maxWind: 10 }).key, 'sunny');
  assert.equal(advice({ periods: P('Cloudy'), minTemp: 14, maxTemp: 24, maxWind: 10 }).key, 'hot');
  assert.equal(advice({ periods: P('Cloudy'), minTemp: 8, maxTemp: 12, maxWind: 10 }).key, 'neutral');
});
test('render smoke', () => {
  clock.setOverride('2026-01-15', '13:00');
  const html = renderWeather({ hourly: hourly(() => 3), daily: { temperature_2m_min: [3], temperature_2m_max: [9], wind_speed_10m_max: [20] }, current: { temperature_2m: 6.4, apparent_temperature: 3.1, weather_code: 3, is_day: 1 } }, clock);
  assert.match(html, /Cloudy/); assert.match(html, /6°/); clock.setOverride('');
});
