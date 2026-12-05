// "Next 12 hours" chart data and scaling. Pure functions; the page turns them into SVG.
export const CHART_HOURS = 12;

/** Up to `n` hourly points starting at the hour containing `nowMs`: [{ t, temp, precip }]. */
export function nextHours(hourly, nowMs, n = CHART_HOURS) {
  const times = hourly?.time || [];
  let start = -1;
  for (let i = 0; i < times.length; i++) { if (times[i] * 1000 <= nowMs) start = i; else break; }
  if (start < 0) start = 0;
  const out = [];
  for (let i = start; i < Math.min(times.length, start + n); i++) {
    out.push({ t: times[i] * 1000, temp: hourly.temperature_2m?.[i] ?? null, precip: hourly.precipitation_probability?.[i] ?? 0 });
  }
  return out;
}

/** Map values to y (larger = higher on screen) between top and bottom; range comes from the data. */
export function scaleY(values, top, bottom) {
  const v = values.filter((x) => typeof x === 'number');
  if (!v.length) return values.map(() => (top + bottom) / 2);
  const min = Math.min(...v), max = Math.max(...v);
  return values.map((x) => (typeof x !== 'number' ? null : max === min ? (top + bottom) / 2 : bottom - ((x - min) / (max - min)) * (bottom - top)));
}

/** Layout for the chart SVG: x positions, temperature y, rain bar heights. */
export function chartLayout(points, { width = 648, left = 28, right = 28, tempTop = 40, tempBottom = 112, rainMax = 84, base = 150 } = {}) {
  const n = points.length, step = n > 1 ? (width - left - right) / (n - 1) : 0;
  const ys = scaleY(points.map((p) => p.temp), tempTop, tempBottom);
  return points.map((p, i) => ({ x: left + i * step, y: ys[i], rainH: Math.max(0, Math.min(100, p.precip)) / 100 * rainMax, base, p }));
}
