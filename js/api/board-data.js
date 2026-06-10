// /js/api/board-data.js
// API LAYER. Reads board-level Trello data (card list + members + per-card entries)
// for the reporting view. No business logic, no rendering. Returns contract-shaped data.
// Reads other cards' shared data by card id via t.get — allowed for cards on the current
// board, so NO REST API key or user token is required (keeps the Power-Up secret-free).
// May import /types only.

import { STORAGE_KEY, STORAGE_VISIBILITY, fromStored } from '../types/contracts.js';

/**
 * @typedef {Object} CardRef
 * @property {string} id
 * @property {string} name
 */

/**
 * All open cards on the current board.
 * @param {object} t
 * @returns {Promise<CardRef[]>}
 */
export async function listCards(t) {
  const cards = await t.cards('id', 'name');
  return cards.map((c) => ({ id: c.id, name: c.name }));
}

/**
 * Board member id -> display name map (for attribution labels).
 * @param {object} t
 * @returns {Promise<Record<string, string>>}
 */
export async function memberNameMap(t) {
  const board = await t.board('members');
  const map = {};
  for (const m of board.members || []) {
    map[m.id] = m.fullName || m.username || m.id;
  }
  return map;
}

/**
 * Read every card's shared time entries on the current board.
 * @param {object} t
 * @param {CardRef[]} cards
 * @returns {Promise<Array<{card: CardRef, entries: import('../types/contracts.js').TimeEntry[]}>>}
 */
export async function readAllCardEntries(t, cards) {
  return Promise.all(
    cards.map(async (card) => {
      const raw = await t.get(card.id, STORAGE_VISIBILITY, STORAGE_KEY, []);
      const entries = Array.isArray(raw)
        ? raw.map(fromStored).filter((e) => e.id && e.date)
        : [];
      return { card, entries };
    })
  );
}
