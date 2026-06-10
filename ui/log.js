// /ui/log.js
// UI LAYER. Renders the card "Log time" form (popup) and "Time Log" section (card back).
// Pure presentation + event handling. All data work goes through services (per dev-rules).

import { loadEntries, addEntry, removeEntry, totalMinutes } from '../js/services/entries.js';
import { memberNameMap } from '../js/api/board-data.js';
import { parseDurationToMinutes, formatMinutes } from '../js/utils/format.js';
import { todayISO } from '../js/utils/datetime.js';

const t = window.TrelloPowerUp.iframe();
const app = document.getElementById('app');
const mode = new URLSearchParams(location.search).get('mode') || 'add';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );

function fit() {
  // Resize popup/section iframe to its content.
  t.sizeTo('#app').catch(() => {});
}

// ---------- Add form (popup) ----------
function renderForm() {
  app.innerHTML = `
    <label for="date">Date</label>
    <input type="date" id="date" value="${todayISO()}" max="${todayISO()}" />
    <div class="hint">Defaults to today. Change it to log time for an earlier day.</div>

    <label for="dur">Time worked</label>
    <input type="text" id="dur" placeholder="e.g. 1.5, 1:30, or 90m" autocomplete="off" />
    <div class="hint">Accepts decimal hours (1.5), H:MM (1:30), or minutes (90m).</div>

    <label for="desc">What you worked on</label>
    <textarea id="desc" maxlength="140" placeholder="Brief description"></textarea>

    <button class="primary" id="save">Save</button>
    <div id="msg"></div>
  `;
  const durEl = document.getElementById('dur');
  const descEl = document.getElementById('desc');
  const msg = document.getElementById('msg');
  durEl.focus();

  document.getElementById('save').addEventListener('click', async () => {
    msg.innerHTML = '';
    const date = document.getElementById('date').value;
    const minutes = parseDurationToMinutes(durEl.value);
    const desc = descEl.value;

    if (minutes === null) {
      msg.innerHTML = `<div class="error">Couldn't read the time. Try 1.5, 1:30, or 90m.</div>`;
      fit();
      return;
    }
    const memberId = t.getContext().member;
    const btn = document.getElementById('save');
    btn.disabled = true;
    btn.textContent = 'Saving…';
    try {
      await addEntry(t, { date, minutes, desc, memberId });
      t.closePopup();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Save';
      msg.innerHTML = `<div class="error">${esc(err.message)}</div>`;
      fit();
    }
  });

  fit();
}

// ---------- Section (card back) ----------
async function renderSection() {
  app.innerHTML = `<div class="empty">Loading…</div>`;
  let entries = [];
  let names = {};
  try {
    [entries, names] = await Promise.all([loadEntries(t), memberNameMap(t).catch(() => ({}))]);
  } catch (e) {
    app.innerHTML = `<div class="error">${esc(e.message)}</div>`;
    fit();
    return;
  }

  const total = totalMinutes(entries);
  const rows = entries
    .map((e) => {
      const who = names[e.memberId] ? ` · ${esc(names[e.memberId])}` : '';
      return `
        <li>
          <div class="entry-main">
            <div><span class="entry-dur">${esc(formatMinutes(e.minutes))}</span></div>
            <div class="entry-desc">${esc(e.desc)}</div>
            <div class="entry-meta">${esc(e.date)}${who}</div>
          </div>
          <button class="del" data-id="${esc(e.id)}" title="Delete entry">Delete</button>
        </li>`;
    })
    .join('');

  app.innerHTML = `
    <div class="total">Total: ${esc(formatMinutes(total))}</div>
    <button class="add-link" id="add">+ Log time</button>
    ${entries.length ? `<ul>${rows}</ul>` : `<div class="empty">No time logged yet.</div>`}
  `;

  document.getElementById('add').addEventListener('click', () =>
    t.popup({ title: 'Log time', url: './log.html?mode=add', height: 300 })
  );

  app.querySelectorAll('.del').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await removeEntry(t, b.dataset.id);
        await renderSection();
      } catch (e) {
        // Non-fatal; leave the list as-is.
      }
    })
  );

  fit();
}

t.render(() => {
  if (mode === 'section') renderSection();
  else renderForm();
});
