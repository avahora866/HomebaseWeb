# Media filter dropdowns (web) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Media tab's checkbox filter groups with summary dropdowns; Fandom/Tags/Genre lists are searchable.

**Architecture:** Two pure helpers in `logic.ts`; a reusable `FilterDropdown.vue` popover; `MediaFilters.vue` renders one row of dropdowns.

**Tech Stack:** Vue 3 `<script setup>`, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-media-filter-dropdowns-design.md`

## Global Constraints
- Filtering behaviour and the `MediaFilters` shape are unchanged; only the controls change.
- Summary text exactly: `Any` / the single value / `N selected`.
- No new dependencies; styles from `src/assets/design-system.css`.
- Checks: `npm run type-check && npx vitest run && npm run build-only`.
- Commit trailers: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_017m7noZVoaChz355R8J2bRC`.

## Review Focus
1. A value that is selected but hidden by the search stays selected, and unchecking another value doesn't drop it.
2. Only one popover open at a time; click outside and Escape close it; it doesn't close when clicking inside (e.g. the search box).
3. A label filter with no values yet shows "None yet" and doesn't open an empty popover.
4. Switching media type closes any open popover and clears its search text.

---

### Task 1: Dropdown filters

**Files:**
- Modify: `src/media/logic.ts`, `src/media/__tests__/logic.test.ts`, `src/media/MediaFilters.vue`
- Create: `src/media/FilterDropdown.vue`

**Interfaces:**
- `filterSummary(selected: string[]): string` — `[]`→`'Any'`, `['A']`→`'A'`, `['A','B']`→`'2 selected'`.
- `matchOptions(options: string[], query: string): string[]` — trims query; blank → all; else case-insensitive substring; keeps order.
- `FilterDropdown.vue` props: `label: string`, `summary: string`, `open: boolean`; emits `toggle`; default slot = popover content.

- [ ] **Step 1: Tests** for `filterSummary` (the three cases) and `matchOptions` (blank, `'  '`, case-insensitive `'nar'` matches `'Naruto'`, no match → `[]`, order kept).
- [ ] **Step 2: Run** `npx vitest run` — FAIL. **Step 3: Implement** helpers, `FilterDropdown.vue` (button `"<label>: <summary> ▾"`, popover below it, outside-click + Escape close via document listener added/removed with `open`), and `MediaFilters.vue`: one flex row holding title search, a dropdown per option filter (checklist), per label filter (search input + checklist via `matchOptions`), Rating and Animation (single-choice lists; summary = current choice label), and Clear. The parent tracks which dropdown is open (one at a time); reset open/search when `info.type` changes.
- [ ] **Step 4: Verify** checks pass. **Step 5: Commit** `Turn the media filters into dropdowns with searchable label lists`.
