export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** '#RRGGBB' + alpha -> rgba(); avoids color-mix, which older WebViews lack. */
export function tint(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}

/** Tap handler that doesn't depend on the WebView synthesising a click (pointerup/touchend/click, de-duplicated per target). */
export function onTap(el, fn) {
  let sx = 0, sy = 0, lastT = 0, lastEl = null, active = false;
  const start = (x, y) => { sx = x; sy = y; active = true; };
  const fire = (e) => { const now = Date.now(); if (e.target === lastEl && now - lastT < 500) return; lastT = now; lastEl = e.target; fn(e); };
  el.addEventListener('pointerdown', (e) => start(e.clientX, e.clientY));
  el.addEventListener('touchstart', (e) => start(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  const end = (e) => {
    if (!active) return; active = false;
    const t = e.changedTouches ? e.changedTouches[0] : e;
    if (Math.hypot(t.clientX - sx, t.clientY - sy) > 20) return;
    fire(e);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('touchend', end, { passive: true });
  el.addEventListener('click', fire);
}
