import test from 'node:test'; import assert from 'node:assert/strict';
import { Scheduler } from '../js/core/scheduler.js';
test('due immediately, then after interval', () => {
  const s = new Scheduler(1000); assert.ok(s.dueNow(5)); s.noteAttempt(5); s.noteSuccess(5);
  assert.ok(!s.dueNow(500)); assert.ok(s.dueNow(1005));
});
test('backoff doubles to cap', () => {
  const s = new Scheduler(1000); s.noteAttempt(1); s.noteFailure(); assert.equal(s.backoff, 10000);
  for (let i = 0; i < 20; i++) s.noteFailure(); assert.equal(s.backoff, 900000);
  s.noteSuccess(2); assert.equal(s.backoff, 0);
});
test('stale after 2x interval', () => {
  const s = new Scheduler(1000); assert.ok(s.isStale(0)); s.noteSuccess(100);
  assert.ok(!s.isStale(2100)); assert.ok(s.isStale(2101));
});
