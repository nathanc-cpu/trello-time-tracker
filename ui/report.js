// /ui/report.js
// UI LAYER. Renders the board-level weekly time report as a stacked bar chart.
// Fetches via the api layer, aggregates via the reporting service, renders with Chart.js.
// No business logic here beyond view state (Me vs Everyone) and drawing.

import { listCards, memberNameMap, readAllCardEntries } from '../js/api/board-data.js';
import { buildWeeklyReport } from '../js/services/reporting.js';

const t = window.TrelloPowerUp.iframe();
const myId = t.getContext().member;

const totalEl = document.getElementById('total');
const statusEl = document.getElementById('status');
const btnMe = document.getElementById('btn-me');
const btnAll = document.getElementById('btn-all');

let scope = 'me'; // 'me' | 'all'
let cardEntries = null; // cached fetch: [{card, entries}]
let chart = null;

// Categorical palette for stacked card series (chart colors are distinct by design;
// the monochromatic rule applies to icons, not data viz).
const PALETTE = [
  '#0c66e4', '#22a06b', '#e2483d', '#9f8fef', '#e09b00',
  '#1d7afc', '#37b24d', '#e8590c', '#6554c0', '#00857a',
  '#d6409f', '#5e6c84', '#0747a6', '#bf2600', '#006644',
];

function shortLabel(weekKey, weekStart) {
  // weekStart is 'YYYY-MM-DD' (Monday). Render as "M/D".
  if (!weekStart) return weekKey;
  const [, m, d] = weekStart.split('-');
  return `${parseInt(m, 10)}/${parseInt(d, 10)}`;
}

function draw() {
  const report = buildWeeklyReport(cardEntries, { memberId: scope === 'me' ? myId : undefined });

  totalEl.innerHTML = `Total logged: <strong>${report.grandTotalHours}h</strong>`;

  const canvas = document.getElementById('chart');
  if (!report.weeks.length) {
    if (chart) { chart.destroy(); chart = null; }
    statusEl.innerHTML = `<div class="empty">No time logged ${scope === 'me' ? 'by you ' : ''}on this board yet.</div>`;
    return;
  }
  statusEl.innerHTML = '';

  const labels = report.weeks.map((wk) => shortLabel(wk, report.weekStarts[wk]));
  const datasets = report.series.map((s, i) => ({
    label: s.label.length > 28 ? s.label.slice(0, 27) + '…' : s.label,
    data: s.data,
    backgroundColor: PALETTE[i % PALETTE.length],
    borderWidth: 0,
  }));

  if (chart) chart.destroy();
  chart = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: { stacked: true, title: { display: true, text: 'Week of' } },
        y: { stacked: true, beginAtZero: true, title: { display: true, text: 'Hours' } },
      },
      plugins: {
        legend: { position: 'right', labels: { boxWidth: 12 } },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}h`,
            footer: (items) => {
              const sum = items.reduce((a, b) => a + b.parsed.y, 0);
              return `Week total: ${Math.round(sum * 100) / 100}h`;
            },
          },
        },
      },
    },
  });
}

function setScope(next) {
  scope = next;
  btnMe.classList.toggle('active', scope === 'me');
  btnAll.classList.toggle('active', scope === 'all');
  if (cardEntries) draw();
}

btnMe.addEventListener('click', () => setScope('me'));
btnAll.addEventListener('click', () => setScope('all'));

async function init() {
  statusEl.innerHTML = `<div class="empty">Loading…</div>`;
  try {
    const cards = await listCards(t);
    // memberNameMap is fetched for completeness/future use; not required for the chart.
    const [entries] = await Promise.all([readAllCardEntries(t, cards), memberNameMap(t).catch(() => ({}))]);
    cardEntries = entries;
    draw();
  } catch (e) {
    statusEl.innerHTML = `<div class="error">Couldn't load the report: ${e.message}</div>`;
  }
}

init();
