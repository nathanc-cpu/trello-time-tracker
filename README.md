# Trello Time Tracker Power-Up

Log time and a brief description on any Trello card — including **retroactively** (pick an
earlier date) — and view a **board-level weekly stacked-bar report** of hours per card.

Built to be simple and secure: **fully client-side, no backend, no API keys, no stored
secrets.** Time data lives in Trello's own per-card storage.

## What you get

- **Log time** button on the card back → quick popup (date, time worked, description).
  Date defaults to today but is editable for end-of-day / retroactive logging.
- **Time Log** section on the card back → list of entries + running total, with delete.
- **Total-hours badges** on the card front and detail view.
- **Time Report** button on the board → full-screen Chart.js stacked bar: hours per week,
  segmented by card, summing to your total. Toggle **My hours** vs **Everyone**.

Time input accepts decimal hours (`1.5`), `H:MM` (`1:30`), or minutes (`90m`).

## Important limitation (by design, not a bug)

Trello allows **~4096 characters of Power-Up data per card**. All of a card's time entries
share that budget, so a single card holds roughly **30–40 entries**. When a card nears the
limit the form warns you; if you hit it, the save is rejected with a clear message (it never
silently drops data). Delete or shorten old entries on that card to continue. This is a hard
Trello platform limit — there is no client-side way around it without a backend.

## Project layout

```
index.html        connector (registers capabilities)
js/types          data contracts + validation
js/utils          pure date/format helpers
js/api            the only code that reads/writes Trello storage
js/services       business logic + report aggregation
js/connector.js   capability wiring
ui/               log + report views
icons/            monochromatic clock icons
tests/            run with `npm test`
```

## Run the tests

```
npm test
```

Covers ISO-week math, the duration parser, entry validation, report aggregation, and the
4096-char storage guard. (27 checks.)

---

## Deploy (pick one host)

The Power-Up is static files served over **HTTPS**. The connector URL Trello needs is the
URL of `index.html` at the site root.

### Option A — GitHub Pages
1. Create a repo, push this folder's contents to the root.
2. Repo **Settings → Pages → Build from branch**, branch `main`, folder `/ (root)`.
3. Your connector URL will be `https://<user>.github.io/<repo>/` (it serves `index.html`).

### Option B — Netlify
1. Drag this folder into the Netlify dashboard, or connect the repo.
2. No build command; publish directory = project root.
3. Connector URL = the site URL Netlify gives you (e.g. `https://<name>.netlify.app/`).

### Option C — Vercel
1. Import the repo (Framework preset: **Other**, no build step).
2. Connector URL = the deployment URL (e.g. `https://<name>.vercel.app/`).

> Whatever host you choose, confirm `https://<your-url>/index.html` loads (blank page is
> expected — the connector renders nothing) and that `https://<your-url>/icons/clock-gray.svg`
> resolves. Icon and iframe URLs are derived from the connector's own origin, so no
> domain is hard-coded.

## Register the Power-Up in Trello

1. Go to **https://trello.com/power-ups/admin** and select your Workspace.
2. **Create new Power-Up.** Set the **Iframe connector URL** to your deployed site root
   (the URL that serves `index.html`, e.g. `https://<name>.netlify.app/`).
3. Open the Power-Up's **Capabilities** and enable:
   - `card-buttons`
   - `card-back-section`
   - `card-detail-badges`
   - `card-badges`
   - `board-buttons`
4. Save. On a board you administer: **Power-Ups → Custom → enable** your Power-Up.
5. Open a card → **Log time**; open the board → **Time Report**.

> Capability names enabled in the admin portal must match the keys in
> `js/connector.js`'s `TrelloPowerUp.initialize({...})`. If you add or remove a capability,
> change it in both places.

## Security notes

- No secrets are stored or transmitted. All data is in Trello `card` / `shared` plugin data,
  visible to anyone who can see the card (same as the card itself).
- The report reads other cards' data via `t.get(cardId, ...)` for cards on the current board —
  this needs **no REST API key or user token**.
- Do not switch any storage to a REST-token flow without revisiting this (see `CLAUDE.md`).

## Notes / future options (not built)

- Cross-board reporting or CSV export would require a backend datastore — intentionally out
  of scope for this version.
- Per-member breakdown in the report currently toggles My hours / Everyone; a full
  per-person stacked view is a straightforward extension of `services/reporting.js`.
