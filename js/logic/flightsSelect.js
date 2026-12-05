export const HOME = { lat: 55.924806452113664, lon: -4.171899231778254 };
export const RADIUS_NM = 6.95; // 8 miles

const FT = 0.3048, KT = 0.514444, FPM = 0.00508;

/** Closest airborne aircraft by adsb.fi `dst` (nm). Excludes alt_baro === 'ground'. */
export function selectClosest(ac) {
  let best = null;
  for (const a of ac || []) {
    if (a.alt_baro === 'ground' || a.lat == null || a.lon == null) continue;
    const d = typeof a.dst === 'number' ? a.dst : Infinity;
    if (!best || d < best.dst) best = { ...a, dst: d };
  }
  return best;
}

export function normalise(a) {
  const alt = typeof a.alt_baro === 'number' ? a.alt_baro : (typeof a.alt_geom === 'number' ? a.alt_geom : null);
  return {
    hex: a.hex, callsign: (a.flight || '').trim(), lat: a.lat, lon: a.lon, dstNm: a.dst,
    altM: alt == null ? null : alt * FT,
    speedMps: typeof a.gs === 'number' ? a.gs * KT : null,
    track: typeof a.track === 'number' ? a.track : null,
    vrMps: typeof a.baro_rate === 'number' ? a.baro_rate * FPM : null,
  };
}

export const formatAltitude = (m) => (m == null ? '--' : `${Math.round(m).toLocaleString('en-GB')} m`);
export const formatSpeed = (mps) => (mps == null ? '--' : `${Math.round(mps * 3.6)} km/h`);
export function formatVR(mps) {
  if (mps == null) return '--';
  const r = Math.round(mps * 10) / 10; if (Math.abs(r) < 0.5) return 'level';
  return `${r > 0 ? '+' : ''}${r.toFixed(1)} m/s`;
}
export function cardinal(deg) { return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]; }

export function haversineKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/** Geometric progress 0..1 along origin->destination from the aircraft's current position. */
export function routeProgress(origin, dest, pos) {
  const a = haversineKm(origin, pos), b = haversineKm(pos, dest);
  if (a + b === 0) return null;
  return Math.min(1, Math.max(0, a / (a + b)));
}

export function parseRoute(j) {
  const r = j?.response?.flightroute; if (!r) return null;
  const place = (p) => p && ({ iata: p.iata_code, city: (p.municipality || '').replace(/^Glasgow$/, 'Glasgow'), lat: p.latitude, lon: p.longitude });
  return { airline: r.airline?.name || '', origin: place(r.origin), dest: place(r.destination) };
}
export function parseType(j) {
  const a = j?.response?.aircraft; if (!a) return null;
  return { type: a.type || '', manufacturer: a.manufacturer || '', reg: a.registration || '' };
}
