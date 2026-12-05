import test from 'node:test'; import assert from 'node:assert/strict';
import { offsetNm, fromOffsetNm, bearingDeg, project, aheadLatLon, TrailStore, buildRadar, flightPhase, distanceLabel, rings } from '../js/logic/radar.js';
import { HOME, RADIUS_NM } from '../js/logic/flightsSelect.js';
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
// helper: a point `nm` away from home on a compass bearing
const at = (brg, nm) => { const r = brg * Math.PI / 180; return fromOffsetNm(HOME, nm * Math.sin(r), nm * Math.cos(r)); };

test('offset and inverse round-trip', () => {
  const p = fromOffsetNm(HOME, 3, -4); const o = offsetNm(HOME, p.lat, p.lon);
  assert.ok(near(o.e, 3) && near(o.n, -4));
});
test('one degree of latitude is 60 nm', () => { assert.ok(near(offsetNm(HOME, HOME.lat + 1, HOME.lon).n, 60)); });
test('bearings: N E S W', () => {
  assert.ok(near(bearingDeg(0, 1), 0)); assert.ok(near(bearingDeg(1, 0), 90)); assert.ok(near(bearingDeg(0, -1), 180)); assert.ok(near(bearingDeg(-1, 0), 270));
});
test('projection: north is up (-y), east is right (+x), radius maps to sizePx', () => {
  const n = at(0, RADIUS_NM), e = at(90, RADIUS_NM / 2);
  const pn = project(HOME, n.lat, n.lon, RADIUS_NM, 200), pe = project(HOME, e.lat, e.lon, RADIUS_NM, 200);
  assert.ok(near(pn.x, 0, 1e-6) && near(pn.y, -200, 1e-6) && !pn.clamped);
  assert.ok(near(pe.x, 100, 1e-6) && near(pe.y, 0, 1e-6)); assert.ok(near(pe.bearing, 90, 1e-6));
});
test('points outside the radius are clamped to the rim, direction kept', () => {
  const p = at(225, RADIUS_NM * 2); const q = project(HOME, p.lat, p.lon, RADIUS_NM, 200);
  assert.ok(q.clamped); assert.ok(near(Math.hypot(q.x, q.y), 200, 1e-6)); assert.ok(near(q.distNm, RADIUS_NM * 2, 1e-6));
  assert.ok(q.x < 0 && q.y > 0); // south-west = left and down
});
test('ahead point: 360 kt for 60 s due east is 6 nm east', () => {
  const f = aheadLatLon(HOME.lat, HOME.lon, 90, 360, 60); const o = offsetNm(HOME, f.lat, f.lon);
  assert.ok(near(o.e, 6, 1e-9) && near(o.n, 0, 1e-9));
});
test('trail store: ages out, caps length, ignores no-movement', () => {
  const t = new TrailStore({ maxPoints: 3, maxAgeMs: 100 });
  t.add('a', 1, 1, 0); t.add('a', 1, 1, 10); assert.equal(t.get('a', 10).length, 1);
  t.add('a', 2, 2, 20); t.add('a', 3, 3, 30); t.add('a', 4, 4, 40); assert.equal(t.get('a', 40).length, 3); assert.equal(t.get('a', 40)[0].lat, 2);
  assert.equal(t.get('a', 125).length, 2); t.prune(1000); assert.equal(t.size, 0);
});
test('buildRadar: filters ground, closest last and flagged, rot from track', () => {
  const a = at(270, 1), b = at(45, 5);
  const ac = [{ hex: 'g', lat: a.lat, lon: a.lon, alt_baro: 'ground' }, { hex: 'far', flight: 'EZY1 ', lat: b.lat, lon: b.lon, alt_baro: 20000, track: 200, gs: 400 }, { hex: 'near', lat: a.lat, lon: a.lon, alt_baro: 3000, track: 95, gs: 250 }];
  const r = buildRadar(ac, { home: HOME, radiusNm: RADIUS_NM, sizePx: 200, now: 0 });
  assert.equal(r.count, 2); assert.equal(r.planes.at(-1).hex, 'near'); assert.ok(r.closest.closest); assert.equal(r.closest.rot, 95);
  assert.equal(r.planes[0].callsign, 'EZY1'); assert.ok(r.closest.ahead.x > r.closest.x); // heading east → ahead is to the right
  assert.deepEqual(buildRadar([], { home: HOME, radiusNm: RADIUS_NM, sizePx: 200 }).closest, null);
});
test('buildRadar with trails: fading trail, oldest first, current excluded', () => {
  const trails = new TrailStore();
  const pts = [at(270, 3), at(270, 2), at(270, 1)];
  let r; pts.forEach((p, i) => { r = buildRadar([{ hex: 'x', lat: p.lat, lon: p.lon, alt_baro: 9000, track: 90, gs: 300 }], { home: HOME, radiusNm: RADIUS_NM, sizePx: 200, now: i * 15000, trails }); });
  const tr = r.closest.trail; assert.equal(tr.length, 2); assert.ok(tr[0].x < tr[1].x); assert.ok(tr[0].opacity < tr[1].opacity);
});
test('missing track/speed degrade gracefully', () => {
  const p = at(0, 2); const r = buildRadar([{ hex: 'y', lat: p.lat, lon: p.lon, alt_baro: 5000 }], { home: HOME, radiusNm: RADIUS_NM, sizePx: 200 });
  assert.equal(r.closest.rot, null); assert.equal(r.closest.ahead, null);
});
test('phase and distance labels', () => {
  const route = { origin: { city: 'London' }, dest: { city: 'Glasgow' } };
  assert.equal(flightPhase({ vrMps: -4.6, altM: 2700 }, route), 'Descending into Glasgow');
  assert.equal(flightPhase({ vrMps: 5, altM: 1500 }, route), 'Climbing out of London');
  assert.equal(flightPhase({ vrMps: 0, altM: 11000 }, null), 'Cruising'); assert.equal(flightPhase({ vrMps: 0.2, altM: 500 }, null), 'Flying low');
  assert.equal(distanceLabel(3.2), '3.7 miles from home'); assert.equal(distanceLabel(0.5), 'Almost overhead');
});
test('rings: 2/4/6/8 miles over the 8-mile radius', () => {
  const r = rings(RADIUS_NM, 200); assert.deepEqual(r.map((x) => x.label), ['2 mi', '4 mi', '6 mi', '8 mi']); assert.ok(near(r.at(-1).r, 200, 0.2));
});
