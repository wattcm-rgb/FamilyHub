import test from 'node:test'; import assert from 'node:assert/strict';
import * as clock from '../js/core/clock.js';
import { renderHome } from '../js/pages/home.js';
test('home composes today/tomorrow, bins, handles missing data', () => {
  clock.setOverride('2026-12-19', '13:00');
  const bins = { collections: [{ date: '2026-12-20', bin: 'grey' }], colours: { grey: '#666' } };
  const calendar = { events: [{ id: '1', cal: 'family', title: 'Dentist', person: 'Lily', allDay: false, start: '2026-12-19T16:15', end: '2026-12-19T17:00' }, { id: '2', cal: 'family', title: 'Panto', person: 'Family', allDay: true, start: '2026-12-20', end: '2026-12-20' }] };
  const h = renderHome({ clock, weather: null, bins, calendar });
  assert.match(h, /Saturday 19 December/); assert.match(h, /16:15/); assert.match(h, /Dentist/); assert.match(h, /Panto/); assert.match(h, /Tomorrow/); assert.match(h, /General/);
  assert.match(renderHome({ clock, weather: null, bins: null, calendar: null }), /Calendar not connected/);
  clock.setOverride('');
});
test('home countdown: Christmas in season, next birthday outside, birthday today', () => {
  const calendar = { events: [], birthdays: [{ name: 'Sam', md: '12-30' }, { name: 'Kit', md: '09-10' }] };
  clock.setOverride('2026-12-05', '10:00');
  assert.match(renderHome({ clock, weather: null, bins: null, calendar }), /sleeps to Christmas/);
  clock.setOverride('2026-09-01', '10:00');
  assert.match(renderHome({ clock, weather: null, bins: null, calendar }), /9<\/div><div class="cd-l">days until Kit’s birthday/);
  clock.setOverride('2026-09-10', '10:00');
  assert.match(renderHome({ clock, weather: null, bins: null, calendar }), /Happy birthday, Kit!/);
  clock.setOverride('2026-09-01', '10:00');
  assert.match(renderHome({ clock, weather: null, bins: null, calendar: { events: [], birthdays: [{ name: 'A', md: '12-31' }, { name: 'B', md: '12-31' }] } }), /A &amp; B’s birthdays/);
  clock.setOverride('');
});

import { weekItems } from '../js/pages/home.js';
test('week view merges runs of the same all-day event and skips ended ones', () => {
  const day = (i, d) => ({ id: String(i), cal: 'family', title: 'Scarborough', person: 'Family', allDay: true, start: d, end: d });
  const evs = [day(1, '2026-12-22'), day(2, '2026-12-23'), day(3, '2026-12-24'), { id: '9', cal: 'family', title: 'Old', person: 'Lily', allDay: false, start: '2026-12-21T09:00', end: '2026-12-21T10:00' }, { id: '8', cal: 'family', title: 'Later', person: 'Lily', allDay: false, start: '2026-12-21T17:00', end: '2026-12-21T18:00' }];
  const items = weekItems(evs, { iso: '2026-12-21' }, 12 * 60);
  assert.deepEqual(items.map((e) => e.title), ['Later', 'Scarborough']);
  assert.equal(items[1].first, '2026-12-22'); assert.equal(items[1].last, '2026-12-24');
});
