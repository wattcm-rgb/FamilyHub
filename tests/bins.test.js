import test from 'node:test'; import assert from 'node:assert/strict';
import { nextCollection, whenLabel, daysAway, prettyDate } from '../js/logic/binsSchedule.js';
import { renderBins } from '../js/pages/bins.js';
const C = [{ date: '2026-12-20', bin: 'grey' }, { date: '2026-12-10', bin: 'blue' }, { date: '2026-12-10', bin: 'food' }, { date: '2026-12-01', bin: 'green' }];
test('earliest date >= today, grouped', () => {
  assert.deepEqual(nextCollection(C, '2026-12-05'), { date: '2026-12-10', bins: ['blue', 'food'] });
  assert.equal(nextCollection(C, '2026-12-10').date, '2026-12-10');
  assert.equal(nextCollection(C, '2026-12-21'), null);
});
test('labels', () => {
  assert.equal(whenLabel('2026-12-10', '2026-12-10'), 'TODAY'); assert.equal(whenLabel('2026-12-11', '2026-12-10'), 'TOMORROW');
  assert.equal(whenLabel('2026-12-20', '2026-12-10'), null); assert.equal(daysAway('2027-01-02', '2026-12-31'), 2);
  assert.equal(prettyDate('2026-12-20'), 'Sun 20 December');
});
test('render', () => {
  const h = renderBins({ collections: C, colours: { blue: '#00f' } }, '2026-12-09');
  assert.match(h, /Tomorrow/); assert.match(h, /Paper/); assert.match(h, /Food Waste/); assert.match(h, /Put them out tonight/); assert.match(h, /General/);
  assert.match(renderBins({ collections: [] }, '2026-12-09'), /No upcoming/);
});

import { binName, joinNames, nightBefore, upcoming } from '../js/logic/binsSchedule.js';
test('bin labels', () => {
  assert.deepEqual(['grey', 'green', 'blue', 'orange', 'food'].map(binName), ['General', 'Garden', 'Paper', 'Other Recycling', 'Food Waste']);
  assert.equal(joinNames(['blue', 'orange', 'food']), 'Paper, Other Recycling and Food Waste');
  assert.equal(joinNames(['grey']), 'General');
  assert.equal(nightBefore('2026-12-09'), 'Tuesday');
  assert.deepEqual(upcoming(C, '2026-12-10', 4).map((c) => c.date), ['2026-12-20']);
});
