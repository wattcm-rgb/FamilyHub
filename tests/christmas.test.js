import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sleepsUntil, entryFor, SEASON_DAYS } from '../js/logic/christmas.js';
const data = JSON.parse(fs.readFileSync(new URL('../data/christmas.json', import.meta.url)));
test('sleeps', () => {
  assert.equal(sleepsUntil('2026-12-24'), 1); assert.equal(sleepsUntil('2026-12-25'), 0); assert.equal(sleepsUntil('2026-09-15'), 101); assert.equal(sleepsUntil('2026-12-26'), -1);
});
test('data sized to season', () => { assert.equal(data.jokes.length + data.facts.length, SEASON_DAYS); });
test('every entry shown exactly once across the season', () => {
  const seen = new Set();
  for (let s = 1; s <= SEASON_DAYS; s++) { const e = entryFor(s, data); assert.ok(e && e.text, 'sleeps ' + s); assert.ok(!seen.has(e.text), 'dupe at ' + s); seen.add(e.text); }
  assert.equal(seen.size, SEASON_DAYS);
});
test('mapping anchors from ESP32 header', () => {
  assert.equal(entryFor(1, data).text, data.jokes[0].setup); assert.equal(entryFor(24, data).text, data.jokes[17].setup); assert.equal(entryFor(2, data).kind, 'fact');
  assert.equal(entryFor(0, data).kind, 'special'); assert.equal(entryFor(-1, data).text, 'Happy Boxing Day!');
});
import { renderChristmas } from '../js/pages/christmas.js';
test('christmas render: advent, weeks, special days', () => {
  const t = (iso) => { const [y, m, d] = iso.split('-').map(Number); return { iso, year: y, month: m, day: d }; };
  const h = renderChristmas(t('2026-12-05'), data, false);
  assert.match(h, /Advent day 5 of 24/); assert.match(h, /sleeps until Christmas/); assert.match(h, /data-pull|Christmas fact/);
  assert.match(renderChristmas(t('2026-10-30'), data, false), /weeks to go/);
  assert.match(renderChristmas(t('2026-12-25'), data, false), /Merry Christmas!/);
  assert.match(renderChristmas(t('2026-12-26'), data, false), /Boxing Day/);
});
