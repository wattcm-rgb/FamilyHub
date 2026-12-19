import test from 'node:test'; import assert from 'node:assert/strict';
import { nextDays, addMinutes, buildEvent, createPayload } from '../js/logic/addEvent.js';
const base = { person: 'Violet', title: ' Swimming gala ', date: '2026-12-12', allDay: true, location: '' };
test('day strip', () => {
  const d = nextDays('2026-12-05', 14);
  assert.equal(d.length, 14); assert.deepEqual(d.slice(0, 3).map((x) => x.label), ['Today', 'Tomorrow', 'Mon 7']); assert.equal(d[13].iso, '2026-12-18');
});
test('time maths', () => { assert.equal(addMinutes('09:45', 30), '10:15'); assert.equal(addMinutes('23:00', 30), '23:30'); });
test('all-day event', () => {
  assert.deepEqual(buildEvent(base), { event: { person: 'Violet', title: 'Swimming gala', date: '2026-12-12', start: null, end: null, allDay: true, location: '' } });
});
test('timed event with duration and custom end', () => {
  assert.deepEqual(buildEvent({ ...base, allDay: false, start: '17:15', dur: 90 }).event.end, '18:45');
  assert.equal(buildEvent({ ...base, allDay: false, start: '17:15', custom: true, end: '19:00' }).event.end, '19:00');
});
test('validation', () => {
  assert.match(buildEvent({ ...base, title: '  ' }).error, /title/i);
  assert.match(buildEvent({ ...base, title: 'x'.repeat(61) }).error, /too long/);
  assert.match(buildEvent({ ...base, date: '' }).error, /date/i);
  assert.match(buildEvent({ ...base, allDay: false, start: '' }).error, /start/i);
  assert.match(buildEvent({ ...base, allDay: false, start: '17:00', custom: true, end: '16:00' }).error, /after/);
  assert.match(buildEvent({ ...base, allDay: false, start: '23:30', dur: 60 }).error, /midnight/);
  assert.equal(buildEvent({ ...base, person: 'Nobody' }).event.person, 'Family');
});
test('payload', () => {
  const p = createPayload('k', buildEvent(base).event);
  assert.equal(p.action, 'create'); assert.equal(p.key, 'k'); assert.equal(p.event.title, 'Swimming gala');
});

test('group categories are accepted', () => {
  assert.equal(buildEvent({ ...base, person: 'Alexa & Violet' }).event.person, 'Alexa & Violet');
  assert.equal(buildEvent({ ...base, person: 'All children' }).event.person, 'All children');
});
