const timeZone = 'Etc/GMT+7'; // Fixed Mountain Standard Time throughout the year.
const formatters = ['short', 'medium'].map(
  (timeStyle) => new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle, timeZone }),
);

export function formatMst(instant, includeSeconds = false) {
  const formatter = includeSeconds ? formatters[1] : formatters[0];
  return formatter.format(new Date(instant)) + ' MST';
}

export function mstDate(instant) {
  return new Date(instant - 7 * 3600000).toISOString().slice(0, 10);
}

export function mstMidnight(date) {
  return Date.parse(date + 'T00:00:00-07:00');
}
