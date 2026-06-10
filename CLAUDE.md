# CLAUDE.md — Trello Time Tracker Power-Up

> Read automatically at the start of every Claude Code session in this project.
> Universal rules live in `dev-rules/` (copied into this project) and `~/.claude/CLAUDE.md`.

## Project Overview

A Trello Power-Up that lets a small team log time + a brief description on individual
cards (retroactive dates supported), and view a board-level weekly stacked-bar report of
hours per card. Fully client-side: no backend, no API keys, no stored secrets. Data lives
in Trello card plugin-data storage.

## Tech Stack

- **Language:** Vanilla JavaScript (ES modules) — no build step.
- **Platform:** Trello Power-Up Client Library (`p.trellocdn.com/power-up.min.js`).
- **Charting:** Chart.js 4 (CDN, report view only).
- **Hosting:** Any static host over HTTPS (GitHub Pages / Netlify / Vercel).
- **Tests:** Node's built-in `assert`, run with `npm test`.

## Architecture (layers — hard boundaries)

```
index.html            ← connector iframe (registers capabilities)
/js
  /types/contracts.js ← TimeEntry + StoredEntry shapes, validation. Imports nothing.
  /utils              ← pure helpers (datetime, format). No imports, no side effects.
  /api                ← ONLY layer that touches Trello storage/board data (t.get/t.set/t.cards).
  /services           ← business logic (entries) + pure aggregation (reporting).
  connector.js        ← capability wiring; delegates to api + services.
/ui                   ← presentation only (log.html/js, report.html/js).
/icons                ← monochromatic clock SVGs.
/tests                ← Node tests for the pure layers.
```

**Hard rules (enforced by review):**
- `/ui` imports from `/services` and `/types` only — never `/api` directly for storage writes.
- `/api` is the only place `t.get` / `t.set` / `t.remove` / `t.cards` / `t.board` appear.
- `/utils` and `/types` import nothing from other layers.
- Cross-layer data uses the contracts in `/types`. The storage adapter is the only place the
  compact `StoredEntry` shape exists.

## Scope Discipline

- Never modify files outside the scope declared in the current task.
- Never change `/types/contracts.js` as a side effect — contract changes get their own task.
- A change to the report view must not touch the logging view, and vice versa.
- Do not introduce new runtime dependencies without approval (Chart.js is the only one).

## Key Constraint

Trello caps plugin data at **4096 characters per scope/visibility pair**. Each card's time log
shares one `card`/`shared` blob, so a single card holds roughly 30–40 entries. `writeEntries`
enforces this and throws a friendly error before writing; the UI warns near the cap.
Do not attempt to work around it by sharding keys — the cap is per scope/visibility, not per key.

## Testing

- `npm test` runs `tests/run.mjs` (pure layers only — utils, contracts, reporting, storage guard).
- Add tests alongside any change to aggregation, parsing, or the budget guard.

## What NOT to Do

- Do not store secrets, tokens, or personal data in `shared` plugin data.
- Do not add a backend or REST token flow unless a future task explicitly requires cross-board
  reporting (current design intentionally avoids both).
