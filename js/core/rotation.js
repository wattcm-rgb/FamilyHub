// Page rotation: every `period` ms, tap pauses for `pauseMs`, swipe moves manually.
export class Rotation {
  constructor({ count, period = 15_000, pauseMs = 60_000 }) {
    this.count = count; this.period = period; this.pauseMs = pauseMs;
    this.index = 0; this.lastMove = 0; this.pausedUntil = 0;
  }
  start(now) { this.lastMove = now; }
  /** Returns new index if it changed, else null. */
  tick(now) {
    if (now < this.pausedUntil || now - this.lastMove < this.period) return null;
    return this.go(this.index + 1, now);
  }
  go(i, now) { this.index = ((i % this.count) + this.count) % this.count; this.lastMove = now; return this.index; }
  pause(now) { this.pausedUntil = now + this.pauseMs; this.lastMove = now; }
  isPaused(now) { return now < this.pausedUntil; }
}
