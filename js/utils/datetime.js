// /js/utils/datetime.js
// PURE date helpers. No domain knowledge, no side effects, no imports (per dev-rules).

/**
 * Local date as 'YYYY-MM-DD'.
 * @param {Date} [d]
 * @returns {string}
 */
export function todayISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Parse 'YYYY-MM-DD' to a local Date at midnight.
 * @param {string} s
 * @returns {Date}
 */
export function parseISO(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * ISO-8601 week key for a 'YYYY-MM-DD' date, e.g. '2026-W24'.
 * ISO weeks start Monday; week 1 is the week containing the year's first Thursday.
 * Returned keys sort chronologically as plain strings.
 * @param {string} dateStr
 * @returns {string}
 */
export function isoWeekKey(dateStr) {
  const date = parseISO(dateStr);
  const target = new Date(date);
  const dayMon0 = (date.getDay() + 6) % 7; // Mon=0 .. Sun=6
  target.setDate(date.getDate() - dayMon0 + 3); // move to Thursday of this week
  const isoYear = target.getFullYear();
  const firstThursday = new Date(isoYear, 0, 4);
  const ftDayMon0 = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - ftDayMon0 + 3);
  const week = 1 + Math.round((target - firstThursday) / (7 * 24 * 3600 * 1000));
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

/**
 * Monday (local) of the ISO week containing dateStr, as 'YYYY-MM-DD'.
 * Useful for human-readable axis labels.
 * @param {string} dateStr
 * @returns {string}
 */
export function isoWeekStart(dateStr) {
  const date = parseISO(dateStr);
  const dayMon0 = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - dayMon0);
  return todayISO(date);
}
