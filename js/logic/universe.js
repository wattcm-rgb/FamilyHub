const utc = (iso) => Date.UTC(...iso.split('-').map((n, i) => (i === 1 ? n - 1 : +n)));

/** Which lesson (0-based) to show on a date: one per day from the start date, repeating only after the whole list. Dates before the start show lesson 1. */
export function lessonIndex(todayISO, startISO, count) {
  const d = Math.round((utc(todayISO) - utc(startISO)) / 86400000);
  return d < 0 ? 0 : d % count;
}
export const lessonFor = (todayISO, data) => data.days[lessonIndex(todayISO, data.start, data.days.length)];

/** Position 0..1 along the ruler for a log10(metres) value. */
export const SCALE_MIN = -35, SCALE_MAX = 27;
export const rulerPos = (log) => Math.min(1, Math.max(0, (log - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)));
