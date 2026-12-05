import { makeSource } from '../core/scheduler.js';
import * as cache from '../core/cache.js';
import { getJSON, hubUrl } from '../core/api.js';
import { LRU } from '../core/cache.js';
import { HOME, RADIUS_NM, selectClosest, normalise, formatAltitude, formatSpeed, formatVR, cardinal, routeProgress, parseRoute, parseType } from '../logic/flightsSelect.js';

const ADSB = (lat, lon, nm) => `https://opendata.adsb.fi/api/v3/lat/${lat}/lon/${lon}/dist/${nm}`;
const ROUTE = (cs) => `https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`;
const TYPE = (hex) => `https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(hex)}`;

let airlines = {};
fetch('data/airlines.json').then((r) => r.json()).then((j) => { airlines = j; }).catch(() => {});

export function renderFlight(f) {
  if (!f) return '<div class="empty">No aircraft overhead</div>';
  const a = f.ac, r = f.route, t = f.type;
  const icao = a.callsign.slice(0, 3).toUpperCase();
  const info = airlines[icao];
  const logo = info?.logo ? `<img class="f-logo" src="assets/logos/${icao}.svg" alt="">` : `<div class="f-logo f-logo-txt">${icao || '?'}</div>`;
  const name = r?.airline || info?.name || icao || 'Unknown';
  const aircraft = t ? [t.manufacturer, t.type].filter(Boolean).join(' ') : '';
  const prog = r?.origin && r?.dest && r.origin.lat != null ? routeProgress(r.origin, r.dest, a) : null;
  const routeBlock = r?.origin && r?.dest
    ? `<div class="f-route"><div><b>${r.origin.iata || ''}</b><span>${r.origin.city || ''}</span></div><div class="f-arrow">→</div><div><b>${r.dest.iata || ''}</b><span>${r.dest.city || ''}</span></div></div>`
    : '<div class="f-route f-noroute">Route unknown</div>';
  const bar = prog == null ? '' : `<div class="f-bar"><div style="width:${Math.round(prog * 100)}%"></div><i style="left:${Math.round(prog * 100)}%">✈</i></div>`;
  const tele = [['Altitude', formatAltitude(a.altM)], ['Speed', formatSpeed(a.speedMps)], ['Track', a.track == null ? '--' : `${Math.round(a.track)}° ${cardinal(a.track)}`], ['Climb', formatVR(a.vrMps)]]
    .map(([k, v]) => `<div class="f-t"><span>${k}</span><b>${v}</b></div>`).join('');
  return `<div class="f-head">${logo}<div><div class="f-air">${name}</div><div class="f-sub">${a.callsign || 'UNKNOWN'}${aircraft ? ' · ' + aircraft : ''}</div></div></div>${routeBlock}${bar}<div class="f-tele">${tele}</div>`;
}

export default {
  id: 'flights', tab: 'Overhead', title: 'Overhead',
  create(ctx) {
    const el = document.createElement('section'); el.className = 'page';
    el.innerHTML = '<div class="empty">Scanning the sky…</div>';
    const routes = new LRU(32), types = new LRU(32);
    let state; // undefined = no data yet, null = empty sky
    const draw = () => { if (state !== undefined) el.innerHTML = renderFlight(state); };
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
        const best = selectClosest(j.ac);
        if (!best) return null;
        const ac = normalise(best);
        const [route, type] = await Promise.all([lookup(routes, ac.callsign, ROUTE(ac.callsign), parseRoute), lookup(types, ac.hex, TYPE(ac.hex), parseType)]);
        return { ac, route, type };
      },
      onData: (d) => { state = d; draw(); },
    });
    return { el, onShow: draw, onHide() {}, tick: (n) => src.tick(n), isStale: () => state !== undefined && src.sched.isStale(Date.now()) };
  },
};
