const P = 'fh:';
export function save(key, data, store = globalThis.localStorage) {
  try { store.setItem(P + key, JSON.stringify({ t: Date.now(), data })); } catch {}
}
export function load(key, store = globalThis.localStorage) {
  try { const v = JSON.parse(store.getItem(P + key)); return v && v.data !== undefined ? v : null; } catch { return null; }
}
export class LRU {
  constructor(max = 32) { this.max = max; this.m = new Map(); }
  has(k) { return this.m.has(k); }
  get(k) { if (!this.m.has(k)) return undefined; const v = this.m.get(k); this.m.delete(k); this.m.set(k, v); return v; }
  set(k, v) { this.m.delete(k); this.m.set(k, v); if (this.m.size > this.max) this.m.delete(this.m.keys().next().value); }
}
