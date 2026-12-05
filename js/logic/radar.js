// Radar geometry for the Overhead page. Pure functions: no DOM, no fetch.
//
// Coordinate system returned to the view:
//   origin (0,0) = home, centre of the radar
//   +x = east, +y = SOUTH (screen convention), units = px
//   radius `sizePx` px = `radiusNm` nautical miles
// A plane icon drawn pointing UP (north) at rest should be given
// `transform="translate(x y) rotate(rot)"`; rot is the true track in degrees
// clockwise from north, which is exactly SVG's rotate() direction.
//
// Projection: local equirectangular (flat-earth) about home. At 8 mi radius
// the error versus great-circle is < 0.01%, far below one pixel.

export const NM_PER_DEG_LAT = 60;
export const MI_PER_NM = 1.150779;
const RAD = Math.PI / 180;

/** Offset of (lat,lon) from home in nautical miles: { e, n } (east, north). */
export function offsetNm(home, lat, lon) {
  return {
    e: (lon - home.lon) * NM_PER_DEG_LAT * Math.cos(home.lat * RAD),
    n: (lat - home.lat) * NM_PER_DEG_LAT,
  };
}

/** Inverse of offsetNm. */
export function fromOffsetNm(home, e, n) {
  return {
    lat: home.lat + n / NM_PER_DEG_LAT,
    lon: home.lon + e / (NM_PER_DEG_LAT * Math.cos(home.lat * RAD)),
  };
}

/** Compass bearing from home to the point, 0..360, clockwise from north. */
export function bearingDeg(e, n) {
  return ((Math.atan2(e, n) / RAD) + 360) % 360;
}

/**
 * Project a lat/lon onto the radar.
 * Points beyond the radius are pulled onto the rim and flagged `clamped`
 * (adsb.fi's dist filter is approximate, so a plane can sit just outside).
 */
export function project(home, lat, lon, radiusNm, sizePx) {
  const { e, n } = offsetNm(home, lat, lon);
  const distNm = Math.hypot(e, n);
  const k = sizePx / radiusNm;
  let x = e * k, y = -n * k, clamped = false;
  if (distNm > radiusNm * (1 + 1e-9)) { const s = radiusNm / distNm; x *= s; y *= s; clamped = true; }
  return { x, y, distNm, bearing: bearingDeg(e, n), clamped };
}

/** Where the plane will be after `seconds`, from track (deg) and ground speed (knots). */
export function aheadLatLon(lat, lon, trackDeg, gsKt, seconds) {
  const d = gsKt * seconds / 3600; // nm
  const home = { lat, lon };
  return fromOffsetNm(home, d * Math.sin(trackDeg * RAD), d * Math.cos(trackDeg * RAD));
}

/**
 * Keeps recent positions per aircraft so the radar can draw a fading trail.
 * Positions older than maxAgeMs are dropped; at most maxPoints are kept.
 * Feed it every poll (15 s), including planes not currently selected.
 */
export class TrailStore {
  constructor({ maxPoints = 8, maxAgeMs = 150_000 } = {}) { this.maxPoints = maxPoints; this.maxAgeMs = maxAgeMs; this.m = new Map(); }
  add(hex, lat, lon, t) {
    if (!hex || lat == null || lon == null) return;
    const a = this.m.get(hex) || [];
    const last = a[a.length - 1];
    if (last && last.lat === lat && last.lon === lon) { last.t = t; return; } // no movement: refresh only
    a.push({ lat, lon, t });
    while (a.length > this.maxPoints) a.shift();
    this.m.set(hex, a);
  }
  get(hex, now) { return (this.m.get(hex) || []).filter((p) => now - p.t <= this.maxAgeMs); }
  prune(now) { for (const [k, a] of this.m) { const f = a.filter((p) => now - p.t <= this.maxAgeMs); if (f.length) this.m.set(k, f); else this.m.delete(k); } }
  get size() { return this.m.size; }
}

const isAirborne = (a) => a && a.alt_baro !== 'ground' && a.lat != null && a.lon != null;

/**
 * Build everything the radar view needs from one adsb.fi response.
 * @param ac       adsb.fi `ac` array
 * @param opts     { home, radiusNm, sizePx, now, trails?: TrailStore, aheadSeconds?: number }
 * @returns {
 *   planes: [{ hex, callsign, x, y, rot|null, distNm, bearing, clamped, closest,
 *              trail: [{x,y,opacity}] (oldest first, excludes current point),
 *              ahead: {x,y}|null }],   // sorted far→near so closest paints last (on top)
 *   count, closest: plane|null
 * }
 */
export function buildRadar(ac, { home, radiusNm, sizePx, now = Date.now(), trails = null, aheadSeconds = 60 }) {
  const air = (ac || []).filter(isAirborne);
  if (trails) { for (const a of air) trails.add(a.hex, a.lat, a.lon, now); trails.prune(now); }
  const planes = air.map((a) => {
    const p = project(home, a.lat, a.lon, radiusNm, sizePx);
    const hasTrack = typeof a.track === 'number';
    let ahead = null;
    if (hasTrack && typeof a.gs === 'number' && a.gs > 30) {
      const f = aheadLatLon(a.lat, a.lon, a.track, a.gs, aheadSeconds);
      const q = project(home, f.lat, f.lon, radiusNm, sizePx);
      ahead = { x: q.x, y: q.y };
    }
    let trail = [];
    if (trails) {
      const pts = trails.get(a.hex, now).slice(0, -1); // drop the current point
      trail = pts.map((t, i) => { const q = project(home, t.lat, t.lon, radiusNm, sizePx); return { x: q.x, y: q.y, opacity: +(0.15 + 0.55 * (i + 1) / pts.length).toFixed(2) }; });
    }
    return { hex: a.hex, callsign: (a.flight || '').trim(), ...p, rot: hasTrack ? a.track : null, closest: false, trail, ahead };
  });
  planes.sort((p, q) => q.distNm - p.distNm);
  const closest = planes.length ? planes[planes.length - 1] : null;
  if (closest) closest.closest = true;
  return { planes, count: planes.length, closest };
}

/** Human status line for the closest plane. vrMps = vertical rate m/s, altM = metres. */
export function flightPhase({ vrMps, altM }, route) {
  const dest = route?.dest?.city, origin = route?.origin?.city;
  if (vrMps != null && vrMps <= -1.5) return dest ? `Descending into ${dest}` : 'Descending';
  if (vrMps != null && vrMps >= 1.5) return origin ? `Climbing out of ${origin}` : 'Climbing';
  if (altM != null && altM < 900) return 'Flying low';
  return 'Cruising';
}

export function distanceLabel(distNm) {
  const mi = distNm * MI_PER_NM;
  return mi < 1 ? 'Almost overhead' : `${mi.toFixed(1)} miles from home`;
}

/** Ring radii (px) and labels for the radar grid, e.g. 2/4/6/8 miles. */
export function rings(radiusNm, sizePx, stepMi = 2) {
  const maxMi = radiusNm * MI_PER_NM, out = [];
  for (let mi = stepMi; mi <= maxMi + 0.01; mi += stepMi) out.push({ r: +(sizePx * (mi / maxMi)).toFixed(1), label: `${Math.round(mi)} mi` });
  return out;
}
