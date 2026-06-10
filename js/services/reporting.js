// /js/services/reporting.js
// SERVICE LAYER. PURE aggregation for the weekly report. Takes already-fetched data and
// returns chart-ready structures. No Trello calls, no DOM. May import /types and /utils.

import { isoWeekKey, isoWeekStart } from '../utils/datetime.js';
import { minutesToHours } from '../utils/format.js';

/**
 * @typedef {Object} WeeklyReport
 * @property {string[]} weeks            ISO week keys, chronological (e.g. '2026-W24').
 * @property {Record<string,string>} weekStarts  week key -> Monday 'YYYY-MM-DD'.
 * @property {Array<{cardId:string,label:string,data:number[]}>} series  one per card; data is hours per week.
 * @property {number[]} weekTotals       total hours per week (stack height).
 * @property {number} grandTotalHours    sum of all hours in scope.
 */

/**
 * Build a stacked-bar dataset: x = ISO weeks, one stacked series per card (value = hours).
 * @param {Array<{card:{id:string,name:string}, entries:import('../types/contracts.js').TimeEntry[]}>} cardEntries
 * @param {{memberId?: string}} [opts] If memberId is given, only that member's entries are counted.
 * @returns {WeeklyReport}
 */
export function buildWeeklyReport(cardEntries, opts = {}) {
  const { memberId } = opts;
  const weekSet = new Set();
  const weekStarts = {};
  const matrix = new Map();      // cardId -> { weekKey: minutes }
  const cardLabels = new Map();  // cardId -> name

  for (const { card, entries } of cardEntries) {
    for (const e of entries) {
      if (memberId && e.memberId !== memberId) continue;
      const wk = isoWeekKey(e.date);
      weekSet.add(wk);
      weekStarts[wk] = isoWeekStart(e.date);
      if (!matrix.has(card.id)) matrix.set(card.id, {});
      const byWeek = matrix.get(card.id);
      byWeek[wk] = (byWeek[wk] || 0) + e.minutes;
      cardLabels.set(card.id, card.name);
    }
  }

  const weeks = [...weekSet].sort(); // ISO week keys sort chronologically as strings

  const series = [];
  for (const [cardId, byWeek] of matrix) {
    const data = weeks.map((wk) => minutesToHours(byWeek[wk] || 0));
    if (data.some((v) => v > 0)) {
      series.push({ cardId, label: cardLabels.get(cardId) || cardId, data });
    }
  }

  // Largest contributor first for a readable stack order and legend.
  const seriesTotal = (s) => s.data.reduce((a, b) => a + b, 0);
  series.sort((a, b) => seriesTotal(b) - seriesTotal(a));

  const weekTotals = weeks.map((_, i) =>
    Math.round(series.reduce((sum, s) => sum + s.data[i], 0) * 100) / 100
  );
  const grandTotalHours = Math.round(weekTotals.reduce((a, b) => a + b, 0) * 100) / 100;

  return { weeks, weekStarts, series, weekTotals, grandTotalHours };
}
