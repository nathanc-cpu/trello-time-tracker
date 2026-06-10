// /ui/report.js
// UI LAYER. Renders the board-level weekly time report as a stacked bar chart.
// Fetches via the api layer, aggregates via the reporting service, renders with Chart.js.

import { listCards, memberNameMap, readAllCardEntries } from '../js/api/board-data.js';
import { buildWeeklyReport } from '../js/services/reporting.js';

const t = window.TrelloPowerUp.iframe();
const myId = (t.getContext() || {}).member;

const totalEl = document.getElementById('total');
const statusEl = document.getElementById('status');
const btnMe = document.getElementById('btn-me');
const btnAll = document.getElementById('btn-all');

let scope = 'me'; // 'me' | 'all'
let cardEntries = null;
let chart = null;
let textColor = '#172b4d';
let gridColor = 'rgba(0,0,0,0.08)';

// Categorical palette for stacked card series (distinct by design; the monochromatic
// rule applies to icons, not data viz).
const PALETTE = [
  '#0c66e4', '#22a06b', '#e2483d', '#9f8fef', '#e09b00',
  '#1d7afc', '#37b24d', '#e8590c', '#6554c0', '#00857a',
  '#d6409f', '#5e6c84', '#0747a6', '#bf2600', '#006644',
];

function applyTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  textColor = dark ? '#c7d1db' : '#172b4d';
  gridColor = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
  if (window.Chart) Chart.defaults.color = textColor;
  if (cardEntries) draw();
}
function initTheme() {
  try {
    const ctx = t.getContext() || {};
    applyTheme(ctx.theme || ctx.initialTheme || 'light');
    if (typeof t.subscribeToThemeChanges === 'function') {
      t.subscribeToThemeChanges(() => applyTheme((t.getContext() || {}).theme || 'light'));
    }
  } catch {
    applyTheme('light');
  }
}

function shortLabel(weekKey, weekStart) {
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
        x: { stacked: true, ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Week of', color: textColor } },
        y: { stacked: true, beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Hours', color: textColor } },
      },
      plugins: {
        legend: { position: 'right', labels: { color: textColor, boxWidth: 12 } },
        tooltip: {
          callbacks: {
            label: (c) => `${c.dataset.label}: ${c.parsed.y}h`,
            footer: (items) => `Week total: ${Math.round(items.reduce((a, b) => a + b.parsed.y, 0) * 100) / 100}h`,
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
  initTheme();
  statusEl.innerHTML = `<div class="empty">Loading…</div>`;
  try {
    const cards = await listCards(t);
    const [entries] = await Promise.all([readAllCardEntries(t, cards), memberNameMap(t).catch(() => ({}))]);
    cardEntries = entries;
    draw();
  } catch (e) {
    statusEl.innerHTML = `<div class="error">Couldn't load the report: ${e.message}</div>`;
  }
}

init();
