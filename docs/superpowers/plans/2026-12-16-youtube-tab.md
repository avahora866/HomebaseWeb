# YouTube tab (web) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A YouTube tab in HomebaseWeb showing playlists and their videos, with the Watch Later upload.

**Architecture:** A new `src/youtube/` feature folder mirroring `src/media/`: `api.ts` (Homebase calls), `logic.ts` (pure filtering, sorting, random pick, durations; unit-tested), `store.ts` (reactive state with sequence guards like `src/media/store.ts`), and Vue components. `App.vue` and `layout/AppNav.vue` gain a `'youtube'` view after Media.

**Tech Stack:** Vue 3 + TypeScript, Vitest.

**Spec:** Homebase repo `docs/superpowers/specs/2026-12-16-youtube-design.md` (backend plan: Homebase `docs/superpowers/plans/2026-12-16-youtube-backend.md`).

## Global Constraints

- Endpoints: `GET /youtube/playlists[?refresh=true]`, `GET /youtube/playlists/{id}/videos[?refresh=true]` → `{ videos, missing }`, `PUT /youtube/watch-later` (body: JSON array of strings) → `{ saved, duplicates, invalid }`. Errors are problem+json with `detail`.
- Watch Later's id is `watch-later`; it is listed first and is the only card with Upload.
- Length buckets: Short `< 10` min, Medium `10–30` min inclusive, Long `> 30` min; videos with no duration match only "Any".
- Area/Topic dropdowns list only Zettle playlists' values (sorted A–Z); Topic lists only the chosen Area's topics; choosing either hides non-Zettle playlists. Search matches `displayTitle`, case-insensitive.
- Video search matches title or channel, case-insensitive. Sorts: title (A–Z) and length (shortest first), default playlist order.
- Open random / Open on YouTube open the video `url` in a new tab (`window.open(url, '_blank', 'noopener')`).
- Checks: `npm run type-check`, `npx vitest run`, `npm run build-only`.

## Review Focus

1. A non-JSON or non-array file picked for upload → a clear message in the page, no request sent (Task 1 `parseWatchLaterFile`).
2. Switching playlists while the previous one still loads → never shows the old playlist's videos (Task 1 store).
3. Changing Area clears a Topic that no longer belongs to it (Task 1 logic).
4. Random pick on an empty filtered list → button disabled, no crash (Task 2).
5. YouTube unconfigured (503) → the grid still shows Watch Later and the server's message (Task 2).

---

### Task 1: API, logic and store

**Files:**
- Create: `src/youtube/types.ts`, `src/youtube/api.ts`, `src/youtube/logic.ts`, `src/youtube/store.ts`
- Test: `src/youtube/__tests__/logic.test.ts`, `src/youtube/__tests__/store.test.ts`

**Interfaces:**
- Produces (`types.ts`): `Playlist { id, title, description, thumbnailUrl: string|null, itemCount, area: string|null, topic: string|null, displayTitle }`; `Video { id, title, channelTitle, description, thumbnailUrl: string|null, durationSeconds: number|null, publishedAt: string|null, viewCount: number|null, likeCount: number|null, url }`; `PlaylistVideos { videos: Video[]; missing: number }`; `UploadResult { saved, duplicates, invalid: string[] }`; `LengthFilter = '' | 'short' | 'medium' | 'long'`; `VideoSort = '' | 'title' | 'length'`.
- `api.ts`: `listPlaylists(refresh?: boolean): Promise<Playlist[]>`, `listVideos(id: string, refresh?: boolean): Promise<PlaylistVideos>`, `uploadWatchLater(ids: string[]): Promise<UploadResult>` — reuse the request/error helper pattern of `src/media/api.ts` (copy it; do not import media's private function).
- `logic.ts`: `areasOf(p: Playlist[]): string[]`; `topicsOf(p: Playlist[], area: string): string[]`; `filterPlaylists(p, { search, area, topic }): Playlist[]`; `filterVideos(v, { search, length }): Video[]`; `sortVideos(v, sort): Video[]` (new array); `formatDuration(s: number|null): string` (`3723`→`1:02:03`, `65`→`1:05`, null→`—`); `formatCount(n: number|null): string` (`1200`→`1.2K`, `3400000`→`3.4M`, null→`—`); `pickRandom<T>(items: T[], rand = Math.random): T|null`; `parseWatchLaterFile(text: string): string[]` (throws `Error('The file must be a JSON list of video IDs')` unless it parses to an array of strings).
- `store.ts`: `createYouTubeStore(api)` / `useYouTubeStore()` exposing `playlists`, `playlistsError`, `loadPlaylists(refresh?)`, `videosById: Record<string, PlaylistVideos>`, `videosLoading`, `videosError`, `openPlaylist(id, refresh?)`, `selectedId`, `upload(ids): Promise<UploadResult>` (on success: reload playlists, drop `videosById['watch-later']`).

- [ ] **Step 1: Write failing tests** — one `it` per logic function with the values above, plus: topics only of the chosen area; area filter hides non-Zettle; length boundaries 600 s → medium, 599 s → short, 1800 s → medium, 1801 s → long, null → only `''`; `parseWatchLaterFile('[1]')` and `'{}'` throw; store: a slow `openPlaylist('a')` resolving after `openPlaylist('b')` leaves `selectedId === 'b'` and does not overwrite b's entry; `upload` success reloads playlists and clears Watch Later's cache.
- [ ] **Step 2:** `npx vitest run src/youtube` → FAIL (modules missing).
- [ ] **Step 3:** Implement the four files.
- [ ] **Step 4:** `npx vitest run src/youtube && npm run type-check` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Add YouTube API, logic and store"`

---

### Task 2: YouTube tab screens

**Files:**
- Create: `src/youtube/YouTubeView.vue` (grid ⇄ playlist), `src/youtube/PlaylistGrid.vue`, `src/youtube/PlaylistView.vue`, `src/youtube/VideoDrawer.vue`, `src/youtube/WatchLaterUpload.vue`
- Modify: `src/App.vue` (add `'youtube'` to `View`, render `YouTubeView` inside the existing `<KeepAlive>`), `src/layout/AppNav.vue` (a "YouTube" link after Media), `README.md` (one paragraph)

**Interfaces:**
- Consumes everything Task 1 produces. Reuse `src/media/FilterDropdown.vue` only if it fits single-select; otherwise plain `<select>`s like the old page.

- [ ] **Step 1: Build the grid** — header with Refresh; search box; Area and Topic selects (Topic disabled until an Area is chosen, reset when Area changes); Clear; cards (thumbnail or a plain placeholder, displayTitle, "N videos", first ~80 chars of description). Error banner with Retry shows `playlistsError` above the grid without hiding Watch Later.
- [ ] **Step 2: Upload** — on the Watch Later card, an "Upload" button opening a hidden `<input type="file" accept=".json,application/json">`; read with `file.text()`, `parseWatchLaterFile`, then `store.upload`; show "Saved N videos" + "(D duplicates, I skipped: …)" when non-zero, or the error. Disabled while uploading.
- [ ] **Step 3: Playlist view** — Back, title, "N of M" (+ "· K unavailable" when `missing > 0`), Refresh, Random pick (opens `VideoDrawer`), Open random; search; Length select (Any/Short/Medium/Long); a table (thumbnail, title + channel, length, description excerpt) with clickable Title and Length headers for sorting; row click opens `VideoDrawer`. Random buttons disabled when the filtered list is empty.
- [ ] **Step 4: Video drawer** — large thumbnail, title, channel, views, likes, length, published date (`toLocaleDateString`), description (pre-wrap), "Open on YouTube" button. Escape/backdrop closes, like `MediaDrawer.vue`.
- [ ] **Step 5: Wire nav, README.**
- [ ] **Step 6: Verify** — `npm run type-check && npx vitest run && npm run build-only` all pass; then click through in a browser against a local Homebase (Watch Later upload with a small file; with no YouTube key the grid shows Watch Later and the 503 message).
- [ ] **Step 7: Commit** — `git commit -m "Add the YouTube tab"`
