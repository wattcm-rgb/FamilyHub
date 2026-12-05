import test from 'node:test'; import assert from 'node:assert/strict';
import { nextBirthday, joinNames } from '../js/logic/birthdays.js';
const L = [{ name: 'Ann', md: '01-09' }, { name: 'Bob', md: '05-11' }, { name: 'Cy', md: '07-29' }, { name: 'Di', md: '07-29' }];
test('next birthday picks the soonest and counts days', () => {
  assert.deepEqual(nextBirthday(L, '2026-12-05'), { names: ['Ann'], md: '01-09', days: 35 });
  assert.equal(nextBirthday(L, '2026-01-09').days, 0);
  assert.deepEqual(nextBirthday(L, '2026-06-01').names, ['Cy', 'Di']);
});
test('wraps to next year and handles 29 Feb', () => {
  assert.equal(nextBirthday([{ name: 'X', md: '02-29' }], '2026-12-31').days, 59);
  assert.equal(nextBirthday([{ name: 'X', md: '02-29' }], '2027-12-31').days, 60);
  assert.equal(nextBirthday([{ name: 'X', md: '02-29' }], '2026-02-28').days, 0);
});
test('empty or bad input', () => {
  assert.equal(nextBirthday([], '2026-01-01'), null); assert.equal(nextBirthday([{ name: 'A', md: 'x' }], '2026-01-01'), null);
  assert.equal(joinNames(['A', 'B']), 'A & B');
});
