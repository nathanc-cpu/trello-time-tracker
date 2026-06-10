// /js/types/contracts.js
// SINGLE SOURCE OF TRUTH for time-entry data shapes. Imports nothing (per dev-rules).
//
// Two shapes intentionally exist:
//   TimeEntry   - the friendly domain shape used by services and UI.
//   StoredEntry - the compact shape actually serialized into Trello card storage,
//                 to conserve the hard 4096-char / scope / visibility budget.
// The storage adapter (js/api/storage.js) is the ONLY place that converts between them.

/**
 * @typedef {Object} TimeEntry
 * @property {string} id        Stable unique id.
 * @property {string} date      Work date 'YYYY-MM-DD' (supports retroactive entry).
 * @property {number} minutes   Duration in whole minutes (> 0).
 * @property {string} desc      Brief description of the work.
 * @property {string} memberId  Trello member id who logged it (attribution).
 */

/**
 * @typedef {Object} StoredEntry
 * @property {string} i  id
 * @property {string} d  date 'YYYY-MM-DD'
 * @property {number} m  minutes
 * @property {string} s  description (summary)
 * @property {string} u  memberId (user)
 */

export const STORAGE_KEY = 'timeEntries';
export const STORAGE_SCOPE = 'card';
export const STORAGE_VISIBILITY = 'shared';

// Trello enforces 4096 characters per scope/visibility pair (verified against Atlassian docs).
export const MAX_BUDGET_CHARS = 4096;
export const SOFT_WARN_RATIO = 0.85;
export const MAX_DESC_LEN = 140;
export const MAX_ENTRY_MINUTES = 24 * 60;

/**
 * Validate a friendly TimeEntry before it is persisted.
 * @param {TimeEntry} e
 * @returns {{ok: boolean, error?: string}}
 */
export function validateEntry(e) {
  if (!e || typeof e !== 'object') return { ok: false, error: 'Entry is missing.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return { ok: false, error: 'Date must be in YYYY-MM-DD format.' };
  if (!Number.isFinite(e.minutes) || e.minutes <= 0) return { ok: false, error: 'Enter a time greater than zero.' };
  if (e.minutes > MAX_ENTRY_MINUTES) return { ok: false, error: 'A single entry cannot exceed 24 hours.' };
  if (typeof e.desc !== 'string' || e.desc.trim().length === 0) return { ok: false, error: 'A description is required.' };
  if (e.desc.length > MAX_DESC_LEN) return { ok: false, error: `Description must be ${MAX_DESC_LEN} characters or fewer.` };
  if (typeof e.memberId !== 'string' || !e.memberId) return { ok: false, error: 'Could not identify the member.' };
  return { ok: true };
}

/**
 * TimeEntry -> StoredEntry (compact).
 * @param {TimeEntry} e
 * @returns {StoredEntry}
 */
export function toStored(e) {
  return { i: e.id, d: e.date, m: Math.round(e.minutes), s: e.desc, u: e.memberId };
}

/**
 * StoredEntry -> TimeEntry, defensive against malformed/legacy rows.
 * @param {StoredEntry} s
 * @returns {TimeEntry}
 */
export function fromStored(s) {
  return {
    id: String(s?.i ?? ''),
    date: String(s?.d ?? ''),
    minutes: Number(s?.m ?? 0),
    desc: String(s?.s ?? ''),
    memberId: String(s?.u ?? ''),
  };
}
