import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lessonIndex, lessonFor, rulerPos } from '../js/logic/universe.js';
import { renderUniverse } from '../js/pages/universe.js';
const data = JSON.parse(fs.readFileSync(new URL('../data/universe.json', import.meta.url)));
test('a full year of complete lessons, no duplicate topics', () => {
  assert.ok(data.days.length >= 365);
  const names = new Set();
  data.days.forEach((d, i) => {
    assert.equal(d.day, i + 1);
    for (const k of ['bigger', 'smaller']) { const e = d[k]; assert.ok(e.name && e.size && e.fact && Number.isFinite(e.log), k + ' ' + d.day); assert.ok(!names.has(e.name), 'dupe ' + e.name); names.add(e.name); }
  });
});
test('bigger entries are bigger than a person, smaller are smaller (except the middle)', () => {
  for (const d of data.days) { if (d.bigger.log < data.human) assert.fail('bigger too small day ' + d.day); if (d.smaller.log > data.human) assert.fail('smaller too big day ' + d.day); }
});
test('lesson cycle', () => {
  const n = data.days.length;
  assert.equal(lessonIndex('2026-12-14', data.start, n), 0);
  assert.equal(lessonIndex('2026-12-13', data.start, n), 0, 'before the start date shows lesson 1, not the last lesson');
  assert.equal(lessonIndex('2027-01-12', data.start, n), 29);
  assert.equal(lessonIndex('2027-01-13', data.start, n), 30);
  assert.equal(lessonIndex('2027-12-13', data.start, n), 364);
  assert.equal(lessonIndex('2027-12-14', data.start, n), 0, 'repeats only after the full list');
  assert.equal(lessonFor('2026-12-15', data).day, 2);
});
test('ruler clamps', () => { assert.equal(rulerPos(-100), 0); assert.equal(rulerPos(100), 1); assert.ok(rulerPos(0.23) > 0.5 && rulerPos(0.23) < 0.6); });
test('render', () => {
  const h = renderUniverse({ iso: '2026-12-14' }, data);
  assert.match(h, new RegExp('Lesson 1 of ' + data.days.length)); assert.match(h, /Mount Everest/); assert.match(h, /A human hair/); assert.match(h, /Smaller than you/);
});
