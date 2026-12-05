import test from 'node:test'; import assert from 'node:assert/strict';
import { nextHours, scaleY, chartLayout } from '../js/logic/weatherChart.js';
const h = { time: Array.from({ length: 48 }, (_, i) => 1000 + i * 3600), temperature_2m: Array.from({ length: 48 }, (_, i) => i % 24), precipitation_probability: Array.from({ length: 48 }, () => 50) };
test('nextHours starts at the current hour and takes 12', () => {
  const pts = nextHours(h, (1000 + 5 * 3600 + 120) * 1000);
  assert.equal(pts.length, 12); assert.equal(pts[0].temp, 5); assert.equal(pts[11].temp, 16);
  assert.equal(nextHours(h, (1000 + 46 * 3600) * 1000).length, 2);
});
test('scaleY uses the data range, not a fixed one', () => {
  assert.deepEqual(scaleY([2, 4, 6], 10, 110), [110, 60, 10]);
  assert.deepEqual(scaleY([-20, -10], 0, 100), [100, 0]);
  assert.deepEqual(scaleY([5, 5], 0, 100), [50, 50]);
  assert.deepEqual(scaleY([1, null, 3], 0, 100), [100, null, 0]);
});
test('chartLayout spreads x evenly and scales rain', () => {
  const L = chartLayout([{ temp: 1, precip: 100 }, { temp: 3, precip: 0 }, { temp: 2, precip: 50 }], { width: 200, left: 10, right: 10, tempTop: 0, tempBottom: 100, rainMax: 80, base: 150 });
  assert.deepEqual(L.map((l) => l.x), [10, 100, 190]); assert.deepEqual(L.map((l) => l.rainH), [80, 0, 40]); assert.equal(L[1].y, 0);
});
