// /js/api/storage.js
// API LAYER. The ONLY module that reads/writes Trello plugin-data storage (t.get/t.set).
// Converts between the compact StoredEntry blob and the friendly TimeEntry contract.
// May import /types and /utils only. Must NEVER import from /ui or /services (per dev-rules).

import {
  STORAGE_KEY,
  STORAGE_SCOPE,
  STORAGE_VISIBILITY,
  MAX_BUDGET_CHARS,
  SOFT_WARN_RATIO,
  toStored,
  fromStored,
} from '../types/contracts.js';

/**
 * Read time entries for a card.
 * @param {object} t Trello iframe/connector handle.
 * @param {string} [cardId] Explicit card id (for cross-card reads on the current board).
 *                          Omit to use the card currently in context.
 * @returns {Promise<import('../types/contracts.js').TimeEntry[]>}
 */
export async function readEntries(t, cardId) {
  const scope = cardId || STORAGE_SCOPE;
  const raw = await t.get(scope, STORAGE_VISIBILITY, STORAGE_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw.map(fromStored).filter((e) => e.id && e.date);
}

/**
 * Compute how many characters a set of entries will occupy in storage.
 * Exposed for testing and for proactive UI warnings.
 * @param {import('../types/contracts.js').TimeEntry[]} entries
 * @returns {number}
 */
export function serializedLength(entries) {
  // +key name +small structural overhead allowance to stay safely under the hard cap.
  return JSON.stringify(entries.map(toStored)).length + STORAGE_KEY.length + 8;
}

/**
 * Persist the full entry list for the card in context.
 * Enforces the 4096-char budget BEFORE writing so the failure is explicit, not silent.
 * @param {object} t
 * @param {import('../types/contracts.js').TimeEntry[]} entries
 * @returns {Promise<{ratio: number}>} Fraction of the budget used after the write.
 * @throws {Error} With a user-facing message if the write would exceed the budget.
 */
export async function writeEntries(t, entries) {
  const used = serializedLength(entries);
  if (used > MAX_BUDGET_CHARS) {
    throw new Error(
      'This card has reached its time-log storage limit (Trello allows ~4096 characters of ' +
        'Power-Up data per card). Delete or shorten older entries before adding more.'
    );
  }
  await t.set(STORAGE_SCOPE, STORAGE_VISIBILITY, STORAGE_KEY, entries.map(toStored));
  return { ratio: used / MAX_BUDGET_CHARS };
}

/**
 * True when storage is near the cap, so the UI can warn before the user hits a hard error.
 * @param {import('../types/contracts.js').TimeEntry[]} entries
 * @returns {boolean}
 */
export function isNearBudget(entries) {
  return serializedLength(entries) / MAX_BUDGET_CHARS >= SOFT_WARN_RATIO;
}
