import test from 'node:test'; import assert from 'node:assert/strict';
import { Rotation } from '../js/core/rotation.js';
test('advances every period, wraps, pauses on tap', () => {
  const r = new Rotation({ count: 3, period: 100, pauseMs: 500 }); r.start(0);
  assert.equal(r.tick(50), null); assert.equal(r.tick(100), 1); assert.equal(r.tick(200), 2); assert.equal(r.tick(300), 0);
  r.pause(300); assert.equal(r.tick(700), null); assert.equal(r.tick(900), 1);
});
