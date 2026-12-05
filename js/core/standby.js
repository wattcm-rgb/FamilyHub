// Night mode (22:00–06:30) and idle screen blanking. Touch wakes for `idleMs`.
export class Standby {
  constructor({ idleMs = 3_600_000 } = {}) { this.idleMs = idleMs; this.lastTouch = 0; }
  touch(now) { this.lastTouch = now; }
  /** Dim only at night, and only if nobody has touched recently. */
  shouldDim({ night, now }) { return night && now - this.lastTouch > this.idleMs; }
}
