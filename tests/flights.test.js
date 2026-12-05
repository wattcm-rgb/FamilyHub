import test from 'node:test'; import assert from 'node:assert/strict';
import { selectClosest, normalise, formatVR, formatAltitude, cardinal, routeProgress, haversineKm, parseRoute } from '../js/logic/flightsSelect.js';
import { renderFlight } from '../js/pages/flights.js';
test('closest airborne, skips ground and no position', () => {
  const ac = [{ hex: 'a', lat: 1, lon: 1, dst: 1, alt_baro: 'ground' }, { hex: 'b', lat: 1, lon: 1, dst: 4, alt_baro: 3000 }, { hex: 'c', lat: 1, lon: 1, dst: 2, alt_baro: 9000 }, { hex: 'd', dst: 0.5, alt_baro: 100 }];
  assert.equal(selectClosest(ac).hex, 'c'); assert.equal(selectClosest([]), null); assert.equal(selectClosest(undefined), null);
});
test('unit conversion', () => {
  const n = normalise({ hex: 'x', flight: 'BAW123  ', lat: 1, lon: 2, dst: 3, alt_baro: 10000, gs: 400, track: 90, baro_rate: -1000 });
  assert.equal(n.callsign, 'BAW123'); assert.equal(Math.round(n.altM), 3048); assert.equal(Math.round(n.speedMps), 206); assert.ok(Math.abs(n.vrMps + 5.08) < 1e-6);
  assert.equal(formatAltitude(n.altM), '3,048 m'); assert.equal(formatVR(0.1), 'level'); assert.equal(formatVR(5.08), '+5.1 m/s'); assert.equal(cardinal(95), 'E'); assert.equal(cardinal(350), 'N');
});
test('route progress', () => {
  const o = { lat: 55, lon: -4 }, d = { lat: 55, lon: 4 };
  assert.ok(Math.abs(routeProgress(o, d, { lat: 55, lon: 0 }) - 0.5) < 0.01);
  assert.ok(haversineKm({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) > 110);
});
test('render', () => {
  assert.match(renderFlight(null, { planes: [], count: 0, closest: null }, '12:00'), /Quiet skies/);
  const route = parseRoute({ response: { flightroute: { airline: { name: 'British Airways' }, origin: { iata_code: 'GLA', municipality: 'Glasgow', latitude: 55.87, longitude: -4.43 }, destination: { iata_code: 'LHR', municipality: 'London', latitude: 51.47, longitude: -0.45 } } } });
  const h = renderFlight({ ac: normalise({ hex: 'x', flight: 'BAW1', lat: 54, lon: -3, dst: 2, alt_baro: 20000, gs: 300, track: 180, baro_rate: 0 }), route, type: { manufacturer: 'Airbus', type: 'A320' } });
  assert.match(h, /British Airways/); assert.match(h, /LHR/); assert.match(h, /Airbus A320/); assert.match(h, /of-track/); assert.match(h, /aircraft in range/);
});
