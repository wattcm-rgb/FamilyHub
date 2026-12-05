import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON, hubUrl } from '../core/api.js';
import { LRU } from '../core/cache.js';
import { hhmm } from '../core/clock.js';
import { HOME, RADIUS_NM, normalise, formatAltitude, formatSpeed, formatVR, cardinal, routeProgress, parseRoute, parseType } from '../logic/flightsSelect.js';
import { buildRadar, TrailStore, flightPhase, distanceLabel, rings } from '../logic/radar.js';
import { esc } from '../ui/util.js';

const ADSB = (lat, lon, nm) => `https://opendata.adsb.fi/api/v3/lat/${lat}/lon/${lon}/dist/${nm}`;
const ROUTE = (cs) => `https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`;
const TYPE = (hex) => `https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(hex)}`;
const SIZE = 200; // radar radius in px; the SVG viewBox is -230 -230 460 470

let airlines = {};
fetch('data/airlines.json').then((r) => r.json()).then((j) => { airlines = j; }).catch(() => {});

const PLANE = 'M0 -14 L3 -4 L13 2 L13 5 L3 2 L2 9 L6 12 L6 14 L0 12.5 L-6 14 L-6 12 L-2 9 L-3 2 L-13 5 L-13 2 L-3 -4 Z';

export function renderRadar(r) {
  const rg = rings(RADIUS_NM, SIZE);
  const rr = rg.map((g, i) => `<circle r="${g.r}" fill="none" stroke="rgba(255,255,255,${i === rg.length - 1 ? '.14' : '.09'})" stroke-width="1"/>`).join('');
  const rl = rg.filter((g) => g.label === '4 mi' || g.label === '8 mi').map((g) => `<text x="6" y="${-g.r + 15}" fill="#636366" font-size="12" font-weight="500">${g.label}</text>`).join('');
  const compass = [['N', 0, -214], ['E', 214, 5], ['S', 0, 224], ['W', -214, 5]].map(([t, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle" fill="#8E8E93" font-size="13" font-weight="600">${t}</text>`).join('');
  const planes = (r?.planes || []).map((p) => {
    if (!p.closest) return `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#8E8E93"/>`;
    const trail = p.trail.map((t) => `<circle cx="${t.x}" cy="${t.y}" r="2.6" fill="#FFC46B" opacity="${t.opacity}"/>`).join('');
    const ahead = p.ahead ? `<line x1="${p.x}" y1="${p.y}" x2="${p.ahead.x}" y2="${p.ahead.y}" stroke="#FFC46B" stroke-opacity=".35" stroke-width="2" stroke-dasharray="4 5"/>` : '';
    const body = p.rot == null ? `<circle cx="${p.x}" cy="${p.y}" r="6" fill="#FFC46B"/>` : `<path d="${PLANE}" fill="#FFC46B" transform="translate(${p.x} ${p.y}) rotate(${p.rot})"/>`;
    return `${trail}${ahead}<circle cx="${p.x}" cy="${p.y}" r="22" fill="#FFC46B" opacity=".16"/>${body}`;
  }).join('');
  return `<svg viewBox="-230 -230 460 470" width="460" height="470" class="rd-svg">${rr}${rl}${compass}${planes}<circle r="14" fill="none" stroke="#fff" stroke-opacity=".35"/><circle r="7" fill="#fff"/></svg>`;
}

function details(f, checked) {
  if (!f) return `<div class="of-quiet"><div class="of-qt">Quiet skies</div><div class="of-qs">No aircraft within 8 miles</div><div class="of-qc">Last checked ${checked}</div></div>`;
  const a = f.ac, r = f.route, t = f.type;
  const icao = a.callsign.slice(0, 3).toUpperCase();
  const info = airlines[icao];
  const logo = info?.logo ? `<img class="of-logo" src="assets/logos/${icao}.svg" alt="">` : `<div class="of-logo txt">${esc(icao || '?')}</div>`;
  const name = r?.airline || info?.name || icao || 'Unknown';
  const aircraft = t ? [t.manufacturer, t.type].filter(Boolean).join(' ') : '';
  const sub = [a.callsign || 'UNKNOWN', aircraft, t?.reg].filter(Boolean).join(' · ');
  const hasRoute = r?.origin && r?.dest;
  const prog = hasRoute && r.origin.lat != null ? routeProgress(r.origin, r.dest, a) : null;
  const route = hasRoute
    ? `<div class="of-route"><div class="of-end"><b>${esc(r.origin.iata || '')}</b><span>${esc(r.origin.city || '')}</span></div><div class="of-line"><div class="of-track"><div class="of-done" style="width:${Math.round((prog ?? 0.5) * 100)}%"></div></div><svg class="of-glyph" style="left:${Math.round((prog ?? 0.5) * 100)}%" width="26" height="26" viewBox="-16 -16 32 32"><path d="${PLANE}" transform="rotate(90)" fill="#FFC46B"/></svg></div><div class="of-end r"><b>${esc(r.dest.iata || '')}</b><span>${esc(r.dest.city || '')}</span></div></div>`
    : `<div class="of-cs">${esc(a.callsign || 'UNKNOWN')}</div>`;
  const status = `${flightPhase({ vrMps: a.vrMps, altM: a.altM }, r)} · ${distanceLabel(a.dstNm)}`;
  const vr = formatVR(a.vrMps).replace('-', '−');
  const tiles = [['Altitude', formatAltitude(a.altM)], ['Speed', formatSpeed(a.speedMps)], ['Heading', a.track == null ? '--' : `${Math.round(a.track)}° ${cardinal(a.track)}`], ['Vertical', vr]]
    .map(([k, v]) => `<div class="of-tile card"><span>${k}</span><b>${v}</b></div>`).join('');
  return `<div class="of-head">${logo}<div><div class="of-air">${esc(name)}</div><div class="of-sub">${esc(sub)}</div></div></div>${route}<div class="of-status">${esc(status)}</div><div class="of-tiles">${tiles}</div>`;
}

export function renderFlight(f, radar, checked = '--:--') {
  const count = radar?.count ?? (f ? 1 : 0);
  return `<div class="pg o-pg"><div class="card o-radar"><div class="o-rh"><span class="label">Overhead</span><span class="o-rc">${count} aircraft in range</span></div><div class="o-rbox">${renderRadar(radar)}<div class="sweep"></div></div></div><div class="o-right">${details(f, checked)}</div></div>`;
}

export default {
  id: 'flights', tab: 'Overhead', title: 'Overhead',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page'; el.style.setProperty('--glow', 'rgba(48,209,88,.08)');
    el.innerHTML = '<div class="empty">Scanning the sky…</div>';
    const routes = new LRU(32), types = new LRU(32), trails = new TrailStore();
    let state; // undefined = no data yet
    const draw = () => { if (state !== undefined) el.innerHTML = renderFlight(state.f, state.radar, hhmm(new Date(state.t))); };
    const get = async (url) => {
      try { return await getJSON(url); } catch (e) {
        if (e.status === 404) throw e;
        if (ctx.cfg.api && ctx.cfg.key) return getJSON(hubUrl(ctx.cfg, 'proxy', { u: url }), { timeout: 20_000 }); // Apps Script relay if browser blocked
        throw e;
      }
    };
    async function lookup(map, key, url, parse) {
      if (!key) return null;
      if (map.has(key)) return map.get(key);
      try { const v = parse(await get(url)); map.set(key, v); return v; }
      catch (e) { if (e.status === 404) map.set(key, null); return null; }
    }
    const src = makeSource({
      id: 'flights', interval: 15_000,
      fetchFn: async () => {
        const j = await get(ADSB(HOME.lat, HOME.lon, RADIUS_NM));
        const radar = buildRadar(j.ac, { home: HOME, radiusNm: RADIUS_NM, sizePx: SIZE, now: Date.now(), trails });
        let f = null;
        if (radar.closest) {
          const raw = (j.ac || []).find((a) => a.hex === radar.closest.hex);
          const ac = normalise({ ...raw, dst: radar.closest.distNm });
          const [route, type] = await Promise.all([lookup(routes, ac.callsign, ROUTE(ac.callsign), parseRoute), lookup(types, ac.hex, TYPE(ac.hex), parseType)]);
          f = { ac, route, type };
        }
        return { f, radar, t: Date.now() };
      },
      onData: (d) => {
        state = d; draw();
        const c = d.f; const icao = c ? c.ac.callsign.slice(0, 3).toUpperCase() : '';
        cache.save('flightsum', { count: d.radar.count, closest: c ? { callsign: c.ac.callsign, icao, logo: !!airlines[icao]?.logo, origin: c.route?.origin?.iata || '', dest: c.route?.dest?.iata || '', altM: c.ac.altM, phase: c.ac.vrMps != null && c.ac.vrMps <= -1.5 ? 'descending' : c.ac.vrMps != null && c.ac.vrMps >= 1.5 ? 'climbing' : '' } : null });
      },
    });
    return { el, onShow: draw, onHide() {}, tick: (n) => src.tick(n), isStale: () => state !== undefined && src.sched.isStale(Date.now()) };
  },
};
