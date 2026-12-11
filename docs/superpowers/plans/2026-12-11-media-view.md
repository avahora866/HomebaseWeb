# HomebaseWeb Media view Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Media tab in HomebaseWeb to browse, filter, add, edit, rate, bump progress on, mark caught up and delete media items stored in Homebase.

**Architecture:** One generic list/drawer/dialog set driven by `GET /media/types`. Pure logic (filtering, sorting, label options, edit diffs, rating steps) lives in plain TypeScript modules with Vitest tests; a small reactive store caches `/media/types` and each type's item list for the session; Vue components render from it.

**Tech Stack:** Vue 3 `<script setup>`, TypeScript, Vite, Vitest (new dev dependency).

**Spec:** `/home/user/Homebase/docs/superpowers/specs/2026-12-11-media-screens-design.md` (sections 2 and 3). The backend contract is in `/home/user/Homebase/docs/superpowers/plans/2026-12-11-media-types-endpoint.md`, Task 2 Interfaces.

## Global Constraints

- Node 22; `npm install` once; checks: `npm run type-check`, `npx vitest run`, `npm run build-only`.
- Follow the repo's existing pattern: feature folder `src/media/` with `types.ts`, `api.ts`; `App.vue` switches views (no router, no state library); shared styles from `src/assets/design-system.css` (`.btn*`, `.dialog*`, `.field`, `.input`, `.table`, `.tag*`, `.card*`).
- API base URL via `resolveApiBaseUrl()` from `src/settings/apiEnvironment.ts`; error text = response body's `message` (then `detail`), as in `src/projects/api.ts` `sendJson`.
- Bumping progress never changes status. Caught Up uses `POST /media/items/{id}/caught-up`.
- Progress floor 0, no upper cap. Ratings 0–5 in 0.5 steps, whole steps when `wholeStarsOnly`.
- List shows only items with `parentId == null`.
- "Waking Homebase up…" appears after 5 s of an unfinished first request; a failure replaces it with the error and a Retry button.
- Commit trailer lines: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_017m7noZVoaChz355R8J2bRC`.

## Review Focus

1. **A quick save Homebase refuses** (e.g. rating 3.5 on a manga) must roll the drawer back to the old value and show the message — tested in Task 1 via `applyOptimistic`/rollback helper, exercised in Task 4.
2. **Clearing a field in the edit dialog** must send `null`, and an untouched field must not be sent at all — `buildPatch` tests.
3. **Label filters on items with no labels** (empty arrays, or the key missing) must not throw and must exclude the item when a value is selected.
4. **Items with null names / null ratings / null logDate** sort last and don't crash sorting.
5. **Switching type while a list is still loading** must not show the old type's items under the new type — the store keys requests by type and ignores stale responses.

---

### Task 1: Vitest, types and pure logic

**Files:**
- Modify: `package.json` (devDependency `vitest`; script `"test": "vitest run"`)
- Modify: `tsconfig.app.json` only if `src/**/__tests__/*` exclusion stops Vitest type-checking — tests live in `src/media/__tests__/` (already excluded from the app build).
- Create: `src/media/types.ts`, `src/media/logic.ts`
- Test: `src/media/__tests__/logic.test.ts`

**Interfaces:**
- Produces in `types.ts`:
  - `type MediaTypeKey = 'FANFICTION'|'WEB_NOVEL'|'NOVEL'|'MANGA'|'COMIC'|'PODCAST'|'MOVIE'|'TV_SHOW'`
  - `type FieldInput = 'text'|'longtext'|'url'|'number'|'rating'|'status'|'publicationStatus'|'kind'|'boolean'|'date'|'labels'`
  - `interface FieldInfo { key: string; label: string; input: FieldInput }`
  - `interface MediaTypeInfo` mirroring the backend record (`type, label, addBy, todoStatus, statuses, publicationStatuses, kinds, wholeStarsOnly, hasCaughtUp, parentKind, childKind, fields, readOnly, filters, sorts`)
  - `interface MediaItem` mirroring `MediaItemView` (`id, mediaType, name, status, publicationStatus, rating, summary, link, comickLink, imdb, isbn, publisher, total, currentProgress, lengthMinutes, animated, kind, parentId, lastUpdated, logDate, authors, fandoms, tags, genres, series, formats, children`), nullable fields typed `| null`, `children: ChildSummary[] | null`
  - `interface ChildSummary { id: number; name: string|null; status: string|null; total: number|null; currentProgress: number|null }`
  - `interface MediaFilters { search: string; options: Record<string, string[]>; labels: Record<string, string[]>; minRating: number | 'unrated' | null; animated: 'all'|'animated'|'live' }`
  - `function emptyFilters(): MediaFilters`
- Produces in `logic.ts`:
  - `filterItems(items: MediaItem[], f: MediaFilters): MediaItem[]` — top-level only; search = case-insensitive name contains; option filters (keys `status`, `publicationStatus`, `kind`) match any selected; label filters (`fandoms`, `tags`, `genres`) match if the item has any selected; `minRating` number keeps rating ≥ it, `'unrated'` keeps rating null; animated three-way. AND across filters.
  - `sortItems(items: MediaItem[], sort: 'name'|'rating'|'logDate'): MediaItem[]` — new array; name A–Z case-insensitive; rating high→low; logDate newest first; nulls last in all.
  - `labelOptions(items: MediaItem[], key: string): string[]` — distinct values across top-level items, A–Z case-insensitive.
  - `buildPatch(original: MediaItem, edited: Record<string, unknown>, fields: FieldInfo[]): Record<string, unknown>` — only keys in `fields` whose value changed. A text/option/number/date field edited to `''` or `null` becomes `null`; number fields are sent as numbers; label arrays are compared as sets and sent as the new array (an emptied list is `[]`).
  - `ratingSteps(wholeStarsOnly: boolean): number[]` — `[0, 0.5, …, 5]` or `[0,1,…,5]`.
  - `withItem(items: MediaItem[], updated: MediaItem): MediaItem[]` — replaces by id (new array), leaves others.
  - `nextProgress(current: number|null, delta: number): number` — `max(0, (current ?? 0) + delta)`.

- [ ] **Step 1: Install Vitest**: `npm install -D vitest`; add the `test` script.
- [ ] **Step 2: Write the failing tests** in `src/media/__tests__/logic.test.ts` (build items with a small `item(overrides)` factory):
  - `filterItems`: hides items with `parentId`; search "dragon" matches "The Dragon's Fic"; status filter `['Caught Up','Updated']` keeps both and drops TBR; fandom filter `['Naruto']` keeps an item with fandoms `['Bleach','Naruto']`, drops one with `[]` and one where `fandoms` is null; `minRating: 4` keeps 4 and 4.5, drops 3.5 and null; `'unrated'` keeps only null; animated `'live'` keeps `animated === false` only; two filters together are ANDed.
  - `sortItems`: by name puts `null` name last and is case-insensitive; by rating `[5, 3, null]`; by logDate newest first, null last; input array not mutated.
  - `labelOptions(items,'fandoms')` → distinct, sorted, ignores children's labels.
  - `buildPatch`: unchanged → `{}`; changed name → `{name}`; cleared summary (`''`) → `{summary: null}`; cleared rating → `{rating: null}`; tags `['a','b']`→`['b','a']` → `{}`; tags → `[]` → `{tags: []}`; a key not in `fields` (e.g. `logDate`) is never included; number field edited from string input `'12'` → `{total: 12}`.
  - `ratingSteps(true)` → `[0,1,2,3,4,5]`; `ratingSteps(false)` has length 11 and includes 3.5.
  - `nextProgress(null, 1)` → 1; `nextProgress(0, -1)` → 0; `nextProgress(12, 1)` → 13.
  - `withItem` replaces by id, keeps order.
- [ ] **Step 3: Run** `npx vitest run` — expected FAIL (modules missing).
- [ ] **Step 4: Implement** `types.ts` and `logic.ts`.
- [ ] **Step 5: Run** `npx vitest run && npm run type-check` — PASS.
- [ ] **Step 6: Commit** `Add media types and filtering logic with Vitest`.

### Task 2: API client and media store

**Files:**
- Create: `src/media/api.ts`, `src/media/store.ts`
- Test: `src/media/__tests__/store.test.ts`

**Interfaces:**
- Consumes: Task 1 types and `withItem`.
- Produces in `api.ts` (same `getJson`/`sendJson` shape as `src/projects/api.ts`, errors carry the body's `message`):
  - `getMediaTypes(): Promise<MediaTypeInfo[]>` — `GET /media/types`
  - `listItems(type: MediaTypeKey): Promise<MediaItem[]>` — `GET /media/items?type=`
  - `getItem(id: number): Promise<MediaItem>`
  - `createItem(body: Record<string, unknown>): Promise<MediaItem>` — `POST /media/items`
  - `patchItem(id: number, body: Record<string, unknown>): Promise<MediaItem>` — `PATCH`
  - `markCaughtUp(id: number): Promise<MediaItem>` — `POST /media/items/{id}/caught-up`
  - `deleteItem(id: number): Promise<void>`
- Produces in `store.ts` — `useMediaStore()` returning a module-level singleton (Vue `reactive`/`ref`):
  - state: `types: MediaTypeInfo[]`, `itemsByType: Partial<Record<MediaTypeKey, MediaItem[]>>`, `loading: boolean`, `waking: boolean`, `error: string | null`, `filtersByType: Partial<Record<MediaTypeKey, MediaFilters>>`
  - `loadTypes(): Promise<void>` (once; no-op when loaded)
  - `loadItems(type, force = false): Promise<void>` — cached unless `force`; sets `waking` after 5 s; ignores a response whose type is no longer the latest request for that type (sequence counter per type)
  - `replaceItem(item: MediaItem): void`, `removeItem(type, id): void`, `addItem(item: MediaItem): void`
  - `typeInfo(type): MediaTypeInfo | undefined`
  - The api functions are injectable for tests: `createMediaStore(api = realApi)` exported, `useMediaStore()` = lazily created default.
- [ ] **Step 1: Write failing store tests** with a fake api (Vitest fake timers): `loadItems` caches (second call doesn't refetch; `force` does); `waking` becomes true after 5 s of a pending request and false when it settles; an older slow response for FANFICTION arriving after a newer one doesn't overwrite it; an error sets `error` to the thrown message and leaves the cache untouched; `replaceItem` swaps by id in the right type's list; `removeItem` drops it; `addItem` appends.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** `npx vitest run && npm run type-check` — PASS.
- [ ] **Step 5: Commit** `Add media API client and session cache`.

### Task 3: Media tab, list, filters and add dialog

**Files:**
- Create: `src/media/MediaView.vue`, `src/media/MediaFilters.vue`, `src/media/AddMediaDialog.vue`
- Modify: `src/App.vue` (view `'media'` after `'projects'`), `src/layout/AppNav.vue` (Media button after Projects; widen the `active`/`navigate` union)

**Interfaces:**
- Consumes: `useMediaStore`, `filterItems`, `sortItems`, `labelOptions`, `emptyFilters`, `createItem`.
- Produces: `MediaView` emits nothing; opens the drawer from Task 4 via a local `selectedId` ref (Task 4 adds the drawer component; in this task a row click sets `selectedId` only).

Behaviour (spec §2 List screen, §3 layout):
- Type switcher (buttons) from `store.types`; remembers filters per type in `store.filtersByType`.
- Search input, filter panel (`MediaFilters.vue`) built from `typeInfo.filters`: option filters as multi-select checkboxes from the type's option list; label filters as multi-select from `labelOptions`; rating as a select (Any / Unrated / ≥1 … ≥5 in the type's steps); animated as All / Animated / Live action. "Clear filters" resets to `emptyFilters()`.
- Count "N of M" where M = top-level items.
- Sort select from `typeInfo.sorts` (labels: Name, Rating, Last checked).
- Table (`.table`): Name, Status, Rating (stars text e.g. "★★★½" or "—"), Progress (`currentProgress / total`, only when the type's fields include `currentProgress`), plus the first two non-`status`/non-`rating` filters' values (labels joined with ", ").
- Refresh button → `loadItems(type, true)`. Loading / "Waking Homebase up…" / error-with-Retry states.
- "Add" opens `AddMediaDialog`: one input for `addBy` (label Link / ISBN / Name), Status select defaulting to `todoStatus`; `createItem({mediaType, [addBy]: value, status})`; on success `store.addItem`, close, set `selectedId` to the new id and show "The rest is filled in by the next weekly update."; on error keep open, show message.

- [ ] **Step 1: Implement** the components and wiring.
- [ ] **Step 2: Verify** `npm run type-check && npx vitest run && npm run build-only` — PASS.
- [ ] **Step 3: Manual check** against a local Homebase if one is reachable (`npm run dev`); otherwise note it as not run in the report.
- [ ] **Step 4: Commit** `Add the Media tab with list, filters and add dialog`.

### Task 4: Detail drawer and edit dialog

**Files:**
- Create: `src/media/MediaDrawer.vue`, `src/media/EditMediaDialog.vue`, `src/media/RatingStars.vue`
- Modify: `src/media/MediaView.vue` (render the drawer for `selectedId`)

**Interfaces:**
- Consumes: `getItem`, `patchItem`, `markCaughtUp`, `deleteItem`, `buildPatch`, `ratingSteps`, `nextProgress`, store mutators.

Behaviour (spec §2 Detail screen, Edit form; §3 drawer like `src/learning/TopicDrawer.vue`, dialogs like `src/learning/FieldDialog.vue`):
- Opening loads `getItem(id)` (for `children`); shows every `fields` then `readOnly` entry by label, "—" when empty; urls as links (`target="_blank" rel="noopener"`); labels as `.tag`s; dates as written.
- Status: select of `statuses` → `patchItem(id,{status})`; Rating: `RatingStars` (clicks in `ratingSteps` increments, click on the current value clears to null) → `patchItem(id,{rating})`; Progress (only when fields include `currentProgress`): `−`, number input, `+` → `patchItem(id,{currentProgress: nextProgress(...)})`. Each quick save updates the drawer at once, then `store.replaceItem(response)`; on refusal restore the previous value and show the message.
- "Caught up" button when `hasCaughtUp` → `markCaughtUp`.
- Children list when `childKind` (name, status, `progress/total`); clicking one opens it in the same drawer, with a "Back to <parent name>" link.
- "Edit" → `EditMediaDialog`: one input per `fields` entry by `input` (`text`/`url` input, `longtext` textarea, `number` (min 0, step 1), `date` input type=date, `boolean` checkbox, `rating` `RatingStars`, option inputs a select with a "None" choice, `labels` chips with free entry and a datalist of `labelOptions` for that key). Save → `patchItem(id, buildPatch(...))`; skip the request when the patch is `{}`; on success replace in store and close; on error stay open with the message.
- "Delete" → `confirm()` text: `Delete "<name>"?` plus ` Its N seasons/issues will be deleted too.` when it has children → `deleteItem`, `store.removeItem`, close the drawer.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Verify** `npm run type-check && npx vitest run && npm run build-only` — PASS.
- [ ] **Step 3: Manual check** as in Task 3, or note not run.
- [ ] **Step 4: Commit** `Add the media detail drawer and edit dialog`.

### Task 5: README

**Files:** Modify: `README.md`

- [ ] **Step 1:** Add a **Media** feature bullet (browse 8 types with search and filters; add by link/ISBN/name; edit fields, rating, progress; Caught Up; delete), add `media/` to the structure block, and add `npm test` (Vitest) to the commands.
- [ ] **Step 2: Verify** `npm run type-check && npx vitest run` — PASS.
- [ ] **Step 3: Commit** `Document the Media tab`.
