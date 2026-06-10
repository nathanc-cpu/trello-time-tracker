// /js/connector.js
// Power-Up entry point. Registers capabilities and wires them to the UI iframes.
// Reads/totals go through the api + services layers — no storage access inline here.

import { readEntries } from './api/storage.js';
import { totalMinutes } from './services/entries.js';
import { formatMinutes } from './utils/format.js';

// Resolve asset/iframe URLs against the connector page origin so the same code works
// on any host (GitHub Pages / Netlify / Vercel) without hard-coded domains.
const BASE = new URL('.', window.location.href).href; // ends with '/'
const ICON_GRAY = BASE + 'icons/clock-gray.svg';
const ICON_WHITE = BASE + 'icons/clock-white.svg';
const ICON_BLACK = BASE + 'icons/clock-black.svg';

const TrelloPowerUp = window.TrelloPowerUp;

TrelloPowerUp.initialize({
  // "Log time" button on the card back -> popup form (supports retroactive dates).
  'card-buttons': function () {
    return [
      {
        icon: ICON_GRAY,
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
      icon: ICON_GRAY,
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
    return [{ text: formatMinutes(mins), icon: ICON_GRAY }];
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
