// Per-source scheduler: fixed interval, exponential backoff on failure (10 s → 15 min cap),
// staleness when last success is older than 2x interval. Time is injected for tests.
export const BACKOFF_INITIAL = 10_000, BACKOFF_CAP = 900_000, STALE_MULT = 2;

export class Scheduler {
  constructor(intervalMs) { this.interval = intervalMs; this.lastAttempt = 0; this.lastSuccess = 0; this.backoff = 0; }
  dueNow(now) { return this.lastAttempt === 0 || now - this.lastAttempt >= (this.backoff || this.interval); }
  noteAttempt(now) { this.lastAttempt = now; }
  noteSuccess(now) { this.lastSuccess = now; this.backoff = 0; }
  noteFailure() { this.backoff = this.backoff ? Math.min(this.backoff * 2, BACKOFF_CAP) : BACKOFF_INITIAL; }
  everSucceeded() { return this.lastSuccess !== 0; }
  isStale(now) { return !this.everSucceeded() || now - this.lastSuccess > this.interval * STALE_MULT; }
}

export const sources = [];

/** Runs fetchFn for a source whenever due. Returns {tick, sched}. */
export function makeSource({ id, interval, fetchFn, onData, onError, cache }) {
  const sched = new Scheduler(interval);
  sched.id = id; sched.lastError = ''; sources.push(sched);
  let busy = false;
  if (cache) { const c = cache.load(id); if (c) onData?.(c.data, { cached: true, t: c.t }); }
  async function tick(now = Date.now()) {
    if (busy || !sched.dueNow(now)) return;
    busy = true; sched.noteAttempt(now);
    try {
      const data = await fetchFn();
      sched.noteSuccess(Date.now()); sched.lastError = ''; cache?.save(id, data); onData?.(data, { cached: false, t: Date.now() });
    } catch (e) { sched.noteFailure(); sched.lastError = (e && e.message) || String(e); onError?.(e); }
    finally { busy = false; }
  }
  return { id, tick, sched };
}
