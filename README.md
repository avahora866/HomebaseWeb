# HomebaseWeb

A desktop web dashboard for the [Homebase](https://github.com/avahora866/Homebase) personal backend.
It is a single-user tool, meant to be run locally (`npm run dev`) and pointed at either a local
Homebase server or the deployed one. The [HomebaseMobile](https://github.com/avahora866/HomebaseMobile)
Flutter app covers much of the same ground on a phone.

## Features

- **Finance**
  - **Budget**: a month calendar of transactions with income, spending and net totals; filter by
    tag; add a note to a transaction or set its tags; upload Starling, Natwest or Amex statement
    CSVs (several at once, each reported separately).
  - **Net Worth**: add, edit and delete hand-maintained balances (savings, property, liabilities, …)
    with per-category totals, alongside the "upcoming expenses" goals.
  - **Investment**: Trading212 portfolio allocation and holdings.
- **Projects**: project tracker with categories, a project list filtered by status and category, and a per-project
  board of tasks with priorities and subtasks.
- **Learning Path**: fields → specialisations → nested topics with 1–5 confidence ratings,
  prerequisites, logs, learning resources and links to projects (which open that project's board).
  Each field card lists what's **Active**: every In Progress resource and linked project in it.
- **Media**: browse the 8 media types (from the backend's `/media/types`) with search, filters, sort
  and an "N of M" count; add an item by link, ISBN or name; edit its fields, rating and progress;
  mark a series Caught Up; delete an item.
- **Settings**: choose which API the app calls (local or production URL); manage the transaction
  tag rules (SQL `UPDATE` statements), re-apply them to every transaction, and import a whole rules
  script at once.

## Tech stack and structure

Vue 3 (`<script setup>`, Composition API), TypeScript, Vite. No router or state library: `App.vue`
switches between top-level views, and each feature folder holds its views, a `types.ts` and an
`api.ts` that calls the backend with `fetch`.

```
src/
  App.vue, main.ts, navigation.ts   app shell and cross-view "open project" hook
  layout/       top navigation
  finance/      Budget, Net Worth, Investment tabs
  projects/     project tracker
  learning/     learning path (fields, specialisations, topic drawer, resources)
  media/        media list, filters, detail drawer, add/edit dialogs, tests
  settings/     API environment switch, tag rules
  assets/       design-system.css (shared styles)
```

## Setup

Requires Node.js `^22.18.0` or `>=24.12.0` (see `engines` in `package.json`).

```sh
npm ci
npm run dev        # http://localhost:5173
```

### Configuration

There are no environment variables or `.env` files. The API base URL is chosen at runtime in
**Settings → API Environment** and stored in the browser's `localStorage`:

- **Local** (default): `http://localhost:8080` — run the Homebase server with its `dev` profile.
- **Production**: the URL you enter there (e.g. your Render URL). If it's left blank, the app falls
  back to local.

The backend only allows CORS from `http://localhost:*` and `http://127.0.0.1:*`, so serve this app
from localhost (the dev server or `npm run preview` both do).

### Other commands

```sh
npm run build      # type-check (vue-tsc) and production build into dist/
npm run preview    # serve the built dist/ locally
npm run type-check # type-check only
npm test           # run the Vitest suite once
```

## Tests

Unit tests use Vitest and cover the Media tab (`src/media/__tests__/`) and the YouTube tab
(`src/youtube/__tests__/`). Run them with
`npm test`. There is no linter. `npm run build` also runs the TypeScript type-check (`vue-tsc`).

## Known limitations

- The backend has no authentication; anyone who can reach the production URL can read and change
  the data this app shows.
- The production URL must be entered on each browser, since it lives in `localStorage`.
- Error details from finance requests (for example why a tag rule was rejected) usually show only as
  a status code, because the backend doesn't send the message for those endpoints. Budget loading
  errors are logged to the browser console only.
- Saving or deleting a single tag rule in Settings doesn't re-apply the rules to existing
  transactions; press re-apply afterwards (importing a rules script does re-apply).
- It is not set up to be deployed anywhere other than localhost (see the CORS note above).
- The Media tab needs the Homebase backend with the `/media/types` endpoint; media items added here
  are filled in by the weekly update.
- The YouTube tab shows your channel's playlists and Watch Later. Playlists need `APP_YOUTUBE_API_KEY`
  and `APP_YOUTUBE_CHANNEL_ID` set on Homebase; without them only Watch Later is listed, and opening
  it explains what's missing. YouTube can't export Watch Later through its API, so upload it with
  **Upload list** on the Watch Later card: a JSON list of video IDs (`["sW9PM9eO-s4", …]`). Each upload
  replaces the whole list. Only public and unlisted playlists can be shown.
