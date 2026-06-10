// /ui/log.js
// UI LAYER. Renders the card "Log time" form (popup) and "Time Log" section (card back).
// Pure presentation + event handling. All data work goes through services (per dev-rules).

import { loadEntries, addEntry, updateEntry, removeEntry, totalMinutes } from '../js/services/entries.js';
import { memberNameMap } from '../js/api/board-data.js';
import { parseDurationToMinutes, formatMinutes } from '../js/utils/format.js';
import { todayISO } from '../js/utils/datetime.js';

const t = window.TrelloPowerUp.iframe();
const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const mode = params.get('mode') || 'add';
const editId = params.get('id');

// Minutes -> "H:MM" for prefilling the editable time field (round-trips through the parser).
const minutesToInput = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );

// --- Theme: read Trello's current theme and reflect it so text stays readable. ---
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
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

function fit() {
  t.sizeTo('#app').catch(() => {});
}

// ---------- Add / Edit form (popup) ----------
async function renderForm(formMode = 'add', id = null) {
  let entry = null;
  if (formMode === 'edit') {
    try {
      const all = await loadEntries(t);
      entry = all.find((e) => e.id === id) || null;
    } catch {
      /* fall through to not-found */
    }
    if (!entry) {
      app.innerHTML = `<div class="error">That entry could not be found — it may have been deleted.</div>`;
      fit();
      return;
    }
  }

  const dateVal = entry ? entry.date : todayISO();
  const durVal = entry ? minutesToInput(entry.minutes) : '';
  const descVal = entry ? entry.desc : '';
  const saveLabel = formMode === 'edit' ? 'Update' : 'Save';

  app.innerHTML = `
    <label for="date">Date</label>
    <input type="date" id="date" value="${esc(dateVal)}" max="${todayISO()}" />
    <div class="hint">${formMode === 'edit' ? 'Change the date to move this entry.' : 'Defaults to today — change it to log an earlier day.'}</div>

    <label for="dur">Time worked</label>
    <input type="text" id="dur" value="${esc(durVal)}" placeholder="e.g. 1.5, 1:30, or 90m" autocomplete="off" />
    <div class="hint">Decimal hours (1.5), H:MM (1:30), or minutes (90m).</div>

    <label for="desc">What you worked on</label>
    <textarea id="desc" maxlength="140" placeholder="Brief description">${esc(descVal)}</textarea>

    <button class="primary" id="save">${saveLabel}</button>
    <div id="msg"></div>
  `;
  const durEl = document.getElementById('dur');
  const msg = document.getElementById('msg');
  setTimeout(() => durEl.focus(), 50);

  document.getElementById('save').addEventListener('click', async () => {
    msg.innerHTML = '';
    const date = document.getElementById('date').value;
    const minutes = parseDurationToMinutes(durEl.value);
    const desc = document.getElementById('desc').value;

    if (!date) { msg.innerHTML = `<div class="error">Pick a date.</div>`; fit(); return; }
    if (minutes === null) {
      msg.innerHTML = `<div class="error">Couldn't read the time. Try 1.5, 1:30, or 90m.</div>`;
      fit();
      return;
    }
    const btn = document.getElementById('save');
    btn.disabled = true;
    btn.textContent = formMode === 'edit' ? 'Updating…' : 'Saving…';
    try {
      if (formMode === 'edit') {
        await updateEntry(t, id, { date, minutes, desc });
      } else {
        const memberId = (t.getContext() || {}).member || '';
        await addEntry(t, { date, minutes, desc, memberId });
      }
      t.closePopup();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = saveLabel;
      msg.innerHTML = `<div class="error">${esc(err.message)}</div>`;
      fit();
    }
  });

  fit();
}

// ---------- Section (card back) ----------
async function renderSection() {
  if (!app.innerHTML) app.innerHTML = `<div class="empty">Loading…</div>`;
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
          <div class="actions">
            <button class="edit" data-id="${esc(e.id)}" title="Edit entry">Edit</button>
            <button class="del" data-id="${esc(e.id)}" title="Delete entry">Delete</button>
          </div>
        </li>`;
    })
    .join('');

  app.innerHTML = `
    <div class="total">Total: ${esc(formatMinutes(total))}</div>
    <button class="add-link" id="add">+ Log time</button>
    ${entries.length ? `<ul>${rows}</ul>` : `<div class="empty">No time logged yet.</div>`}
  `;

  // Trello requires the originating mouse event to anchor a popup opened from inside an iframe.
  document.getElementById('add').addEventListener('click', (e) =>
    t.popup({ title: 'Log time', url: './log.html?mode=add', height: 320, mouseEvent: e })
  );

  app.querySelectorAll('.edit').forEach((b) =>
    b.addEventListener('click', (e) =>
      t.popup({
        title: 'Edit time',
        url: `./log.html?mode=edit&id=${encodeURIComponent(b.dataset.id)}`,
        height: 320,
        mouseEvent: e,
      })
    )
  );

  app.querySelectorAll('.del').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await removeEntry(t, b.dataset.id);
        await renderSection();
      } catch {
        /* leave list as-is on failure */
      }
    })
  );

  fit();
}

// --- Boot. Render directly (do NOT gate the popup behind t.render — it won't fire there). ---
initTheme();
if (mode === 'section') {
  renderSection();
  // Re-render when Trello signals a refresh (e.g. data changed elsewhere).
  if (typeof t.render === 'function') t.render(() => renderSection());
} else if (mode === 'edit') {
  renderForm('edit', editId);
} else {
  renderForm('add');
}
