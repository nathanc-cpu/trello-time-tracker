// /js/connector.js
// Power-Up entry point. Registers capabilities and wires them to the UI iframes.
// Reads/totals go through the api + services layers — no storage access inline here.

import { readEntries } from './api/storage.js';
import { totalMinutes } from './services/entries.js';
import { formatMinutes } from './utils/format.js';

// Resolve asset/iframe URLs against the connector page origin so the same code works
// on any host (GitHub Pages / Netlify / Vercel) without hard-coded domains.
const BASE = new URL('.', window.location.href).href; // ends with '/'
// Trello tints "monochrome" icons to match the active theme, and that filter is
// calibrated for a solid BLACK source icon. Use the black clock for all single-icon
// (card) capabilities so Trello recolors it to match native badges/text in both themes.
// board-buttons takes an explicit {dark, light} pair instead.
const ICON_WHITE = BASE + 'icons/clock-white.svg';
const ICON_BLACK = BASE + 'icons/clock-black.svg';
// Pre-colored to Trello's native subtle icon gray per theme. Used with monochrome:false
// on the card-front badge so Trello does NOT re-tint it (its filter over-brightens in dark mode).
const ICON_SUBTLE_DARK = BASE + 'icons/clock-subtle-dark.svg';
const ICON_SUBTLE_LIGHT = BASE + 'icons/clock-subtle-light.svg';
const isDark = (t) => ((t.getContext() || {}).theme || (t.getContext() || {}).initialTheme) === 'dark';

const TrelloPowerUp = window.TrelloPowerUp;

TrelloPowerUp.initialize({
  // "Log time" button on the card back -> popup form (supports retroactive dates).
  'card-buttons': function () {
    return [
      {
        icon: ICON_BLACK,
        text: 'Log time',
        callback: function (t) {
          return t.popup({
            title: 'Log time',
            url: BASE + 'ui/log.html?mode=add',
            height: 300,
          });
        },
      },
    ];
  },

  // Section on the card back listing this card's entries + running total.
  'card-back-section': function (t) {
    return {
      title: 'Time Log',
      icon: ICON_BLACK,
      content: {
        type: 'iframe',
        url: t.signUrl(BASE + 'ui/log.html?mode=section'),
        height: 240,
      },
    };
  },

  // Total-hours badge shown on the expanded card.
  'card-detail-badges': async function (t) {
    const entries = await readEntries(t);
    const mins = totalMinutes(entries);
    if (!mins) return [];
    return [{ title: 'Time logged', text: formatMinutes(mins), color: 'blue' }];
  },

  // Compact total-hours badge on the card front.
  'card-badges': async function (t) {
    const entries = await readEntries(t);
    const mins = totalMinutes(entries);
    if (!mins) return [];
    // monochrome:false => Trello shows the icon as authored (no over-bright filter).
    return [{
      text: formatMinutes(mins),
      icon: isDark(t) ? ICON_SUBTLE_DARK : ICON_SUBTLE_LIGHT,
      monochrome: false,
    }];
  },

  // "Time Report" button on the board -> full-screen weekly stacked bar chart.
  'board-buttons': function () {
    return [
      {
        icon: { dark: ICON_WHITE, light: ICON_BLACK },
        text: 'Time Report',
        callback: function (t) {
          return t.modal({
            title: 'Weekly Time Report',
            url: BASE + 'ui/report.html',
            fullscreen: true,
          });
        },
      },
    ];
  },
});
