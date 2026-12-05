import test from 'node:test'; import assert from 'node:assert/strict';
import * as c from '../js/core/clock.js';
test('night window 22:00-06:30', () => {
  const at = (h, m) => new Date(Date.UTC(2026, 0, 15, h, m)); // January = GMT
  assert.ok(c.isNight(at(22, 0))); assert.ok(c.isNight(at(3, 0))); assert.ok(c.isNight(at(6, 29)));
  assert.ok(!c.isNight(at(6, 30))); assert.ok(!c.isNight(at(21, 59))); assert.ok(!c.isNight(at(12, 0)));
});
test('override date keeps time of day', () => {
  c.setOverride('2026-12-24', '09:15');
  assert.equal(c.today().iso, '2026-12-24'); assert.equal(c.hhmm(), '09:15'); c.setOverride('');
});
test('addDaysISO', () => { assert.equal(c.addDaysISO('2026-12-31', 1), '2027-01-01'); });
