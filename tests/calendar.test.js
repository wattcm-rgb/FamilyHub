import test from 'node:test'; import assert from 'node:assert/strict';
import { eventsByDay, monthGrid, monthTitle, splitSuggested, personColour, involves, initials } from '../js/logic/calendar.js';
import { renderCalendar } from '../js/pages/calendar.js';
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
  const ev = [{ id: 'a', cal: 'family', title: 'Swim <gala>', person: 'Violet', allDay: false, start: '2026-12-12T09:00', end: '2026-12-12T11:00' }, { id: 'b', cal: 'suggested', title: 'Nativity', person: 'Alexa', allDay: true, start: '2026-12-15', end: '2026-12-15' }, { id: 'c', cal: 'family', title: 'Trip', person: 'Lily', allDay: true, start: '2026-12-14', end: '2026-12-17' }];
  const h = renderCalendar({ events: ev }, { filter: new Set(), sel: null }, '2026-12-05');
  assert.match(h, /December/); assert.match(h, /Swim &lt;gala&gt;/); assert.match(h, /1 of 1/); assert.match(h, /pl sug/); assert.match(h, /pl bar l/);
  assert.match(h, /data-new/); assert.match(h, /data-act="approve"/);
  const f = renderCalendar({ events: ev }, { filter: new Set(['Lily']), sel: null }, '2026-12-05');
  assert.ok(!/Swim/.test(f)); assert.match(f, /Trip/);
  assert.equal(splitSuggested(ev).suggested.length, 1); assert.equal(personColour('Chris'), '#0A84FF'); assert.equal(personColour(null), '#FFD60A'); assert.equal(monthTitle('2026-12-05'), 'December 2026');
});

import { shiftMonth } from '../js/logic/calendar.js';
test('shiftMonth moves across year ends', () => {
  assert.equal(shiftMonth('2026-12-08', 1), '2027-01-01');
  assert.equal(shiftMonth('2027-01-15', -2), '2026-11-01');
  assert.equal(shiftMonth('2026-12-08', 0), '2026-12-01');
});
test('renderCalendar shows the viewed month with arrows, Today and search', () => {
  const h = renderCalendar({ events: [] }, { filter: new Set(), sel: null, view: '2027-02-01' }, '2026-12-08');
  assert.match(h, /February/); assert.match(h, /data-nav="-1"/); assert.match(h, /data-today/); assert.match(h, /class="sin"/);
  const now = renderCalendar({ events: [] }, { filter: new Set(), sel: null }, '2026-12-08');
  assert.doesNotMatch(now, /data-today/);
});

test('group categories include the children they cover', () => {
  assert.ok(involves('Alexa & Violet', 'Alexa') && involves('Alexa & Violet', 'Violet'));
  assert.ok(!involves('Alexa & Violet', 'Lily'));
  assert.ok(['Lily', 'Alexa', 'Violet'].every((c) => involves('All children', c)));
  assert.ok(!involves('All children', 'Chris') && involves(null, 'Family') && !involves('Lily', 'Alexa'));
  assert.equal(initials('Alexa & Violet'), 'A&V'); assert.equal(initials('All children'), 'All'); assert.equal(initials('Lily'), 'L'); assert.equal(initials(null), 'F');
  assert.notEqual(personColour('All children'), personColour('Family'));
});
import { renderMonth } from '../js/pages/calendar.js';
test('filtering by a child also shows their group events', () => {
  const ev = [{ id: '1', cal: 'family', title: 'Pantomime', person: 'All children', allDay: true, start: '2026-12-21', end: '2026-12-21' }, { id: '2', cal: 'family', title: 'Swim', person: 'Alexa & Violet', allDay: true, start: '2026-12-22', end: '2026-12-22' }, { id: '3', cal: 'family', title: 'Dentist', person: 'Lily', allDay: true, start: '2026-12-23', end: '2026-12-23' }];
  const html = (f) => renderMonth(ev, '2026-12-19', { filter: new Set(f) });
  assert.match(html(['Alexa']), /Pantomime/); assert.match(html(['Alexa']), /Swim/); assert.doesNotMatch(html(['Alexa']), /Dentist/);
  assert.match(html(['Lily']), /Pantomime/); assert.doesNotMatch(html(['Lily']), /Swim/);
  assert.match(html([]), /Dentist/);
});
