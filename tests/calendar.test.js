import test from 'node:test'; import assert from 'node:assert/strict';
import { eventsByDay, monthGrid, monthTitle, splitSuggested, personColour } from '../js/logic/calendar.js';
import { renderMonth, renderSuggested } from '../js/pages/calendar.js';
test('month grid is Monday-first, whole weeks', () => {
  const g = monthGrid('2026-12-05'); // 1 Dec 2026 is a Tuesday
  assert.equal(g[0][0], '2026-11-30'); assert.equal(g[0][1], '2026-12-01'); assert.equal(g.length, 5); assert.equal(g.at(-1).at(-1), '2027-01-03');
  assert.equal(monthGrid('2026-02-10').length, 5); assert.equal(monthGrid('2026-08-10').length, 6);
});
test('multi-day and sorting', () => {
  const m = eventsByDay([{ id: '1', title: 'Trip', start: '2026-12-10', end: '2026-12-12', allDay: true }, { id: '2', title: 'B', start: '2026-12-10T15:00', end: '2026-12-10T16:00', allDay: false }, { id: '3', title: 'A', start: '2026-12-10T09:00', end: '2026-12-10T10:00', allDay: false }]);
  assert.deepEqual(Object.keys(m).sort(), ['2026-12-10', '2026-12-11', '2026-12-12']);
  assert.deepEqual(m['2026-12-10'].map((e) => e.id), ['1', '3', '2']);
});
test('render', () => {
  const ev = [{ id: 'a', cal: 'family', title: 'Swim <gala>', person: 'Violet', allDay: false, start: '2026-12-12T09:00', end: '2026-12-12T11:00' }, { id: 'b', cal: 'suggested', title: 'Nativity', person: 'Alexa', allDay: true, start: '2026-12-15', end: '2026-12-15' }];
  const h = renderMonth(ev, '2026-12-05');
  assert.match(h, /December 2026/); assert.match(h, /Swim &lt;gala&gt;/); assert.match(h, /1 to review/); assert.match(h, /class="chip sug"/);
  assert.equal(splitSuggested(ev).suggested.length, 1); assert.match(renderSuggested(splitSuggested(ev).suggested), /data-act="approve"/);
  assert.equal(personColour('Chris'), '#3B82F6'); assert.equal(personColour(null), '#F5C542'); assert.equal(monthTitle('2026-12-05'), 'December 2026');
});
