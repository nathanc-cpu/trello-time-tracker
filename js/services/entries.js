// /js/services/entries.js
// SERVICE LAYER. Business rules for adding/removing/sorting/totaling time entries.
// Talks to the storage API; never touches t.get/t.set directly. May import /api, /types, /utils.

import { validateEntry } from '../types/contracts.js';
import { readEntries, writeEntries, isNearBudget } from '../api/storage.js';

/** Short, collision-resistant id (keeps stored blob small). */
function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().slice(0, 8);
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Sort newest work-date first; ties broken by id for stability.
 * @param {import('../types/contracts.js').TimeEntry[]} entries
 * @returns {import('../types/contracts.js').TimeEntry[]}
 */
export function sortEntries(entries) {
  return [...entries].sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1
  );
}

/**
 * Load and sort entries for the card in context.
 * @param {object} t
 */
export async function loadEntries(t) {
  return sortEntries(await readEntries(t));
}

/**
 * Add a new entry. Validates, persists, returns the updated (sorted) list.
 * @param {object} t
 * @param {{date: string, minutes: number, desc: string, memberId: string}} input
 * @returns {Promise<{entries: import('../types/contracts.js').TimeEntry[], nearLimit: boolean}>}
 */
export async function addEntry(t, input) {
  const entry = {
    id: newId(),
    date: input.date,
    minutes: input.minutes,
    desc: (input.desc || '').trim(),
    memberId: input.memberId,
  };
  const v = validateEntry(entry);
  if (!v.ok) throw new Error(v.error);

  const existing = await readEntries(t);
  const updated = [...existing, entry];
  await writeEntries(t, updated); // throws if over budget — surfaced to the UI
  return { entries: sortEntries(updated), nearLimit: isNearBudget(updated) };
}

/**
 * Update an existing entry's date / minutes / desc. Preserves id and original author (memberId).
 * @param {object} t
 * @param {string} id
 * @param {{date?: string, minutes?: number, desc?: string}} patch
 * @returns {Promise<{entries: import('../types/contracts.js').TimeEntry[], nearLimit: boolean}>}
 */
export async function updateEntry(t, id, patch) {
  const existing = await readEntries(t);
  const idx = existing.findIndex((e) => e.id === id);
  if (idx === -1) throw new Error('That entry no longer exists — it may have been deleted.');

  const merged = {
    ...existing[idx],
    ...patch,
    id, // never reassigned
    memberId: existing[idx].memberId, // editing does not change who logged it
    desc: (patch.desc ?? existing[idx].desc).trim(),
  };
  const v = validateEntry(merged);
  if (!v.ok) throw new Error(v.error);

  const updated = [...existing];
  updated[idx] = merged;
  await writeEntries(t, updated); // throws if over budget
  return { entries: sortEntries(updated), nearLimit: isNearBudget(updated) };
}

/**
 * Remove an entry by id.
 * @param {object} t
 * @param {string} id
 */
export async function removeEntry(t, id) {
  const existing = await readEntries(t);
  const updated = existing.filter((e) => e.id !== id);
  await writeEntries(t, updated);
  return { entries: sortEntries(updated), nearLimit: isNearBudget(updated) };
}

/**
 * Total minutes for a list, optionally restricted to one member.
 * @param {import('../types/contracts.js').TimeEntry[]} entries
 * @param {string} [memberId]
 * @returns {number}
 */
export function totalMinutes(entries, memberId) {
  return entries
    .filter((e) => !memberId || e.memberId === memberId)
    .reduce((sum, e) => sum + e.minutes, 0);
}
