// Dates are YYYY-MM-DD strings, so they compare correctly with < and >.
const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date, days) {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function nightsBetween(start, end) {
  if (!start || !end) return 0;
  return Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS));
}

// Ranges run from the first night up to, but not including, the end date.
export function overlapsAny(ranges, start, end) {
  return ranges.some((range) => range.start < end && range.end > start);
}
