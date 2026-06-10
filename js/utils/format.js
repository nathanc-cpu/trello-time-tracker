// /js/utils/format.js
// PURE formatting/parsing helpers. No imports, no side effects (per dev-rules).

/**
 * Parse a flexible duration string into whole minutes, or null if invalid.
 * Accepts: "1.5" (decimal hours), "1:30" (H:MM), "90m", "1h", "1h30", "1h30m", "45m".
 * @param {string|number} raw
 * @returns {number|null}
 */
export function parseDurationToMinutes(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return null;

  // H:MM
  let m = s.match(/^(\d+):([0-5]?\d)$/);
  if (m) return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);

  // Xh, XhY, XhYm (with optional decimal hours)
  m = s.match(/^(\d+(?:\.\d+)?)\s*h(?:\s*(\d+)\s*m?)?$/);
  if (m) {
    const minutes = Math.round(parseFloat(m[1]) * 60) + (m[2] ? parseInt(m[2], 10) : 0);
    return minutes > 0 ? minutes : null;
  }

  // Ym
  m = s.match(/^(\d+)\s*m$/);
  if (m) return parseInt(m[1], 10) || null;

  // Plain decimal hours
  const dec = Number(s);
  if (Number.isFinite(dec) && dec > 0) return Math.round(dec * 60);

  return null;
}

/**
 * Minutes -> "Xh Ym" / "Xh" / "Ym".
 * @param {number} min
 * @returns {string}
 */
export function formatMinutes(min) {
  min = Math.round(min);
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

/**
 * Minutes -> decimal hours rounded to 2 decimal places (chart values).
 * @param {number} min
 * @returns {number}
 */
export function minutesToHours(min) {
  return Math.round((min / 60) * 100) / 100;
}
