# Media filter dropdowns — short design

Applies to HomebaseWeb (`src/media/MediaFilters.vue`) and HomebaseMobile (`lib/widgets/media_filter_sheet.dart`).
Follows `/home/user/Homebase/docs/superpowers/specs/2026-12-11-media-screens-design.md`; only the filter controls change.

## Intent
The option and label filters (Status, Publication status, Type, Fandom, Tags, Genre) were rendered as checkbox
lists / chip walls showing every value at once, copied from the old MediaTracker UI. With dozens of fandoms and
tags this is a wall of controls, and a long scroll on mobile. The user asked for dropdowns, with a searchable
fandom list.

## Goals
- Every option/label filter is a dropdown that, closed, shows a one-line summary:
  `Any` (nothing picked), the value itself (one picked), or `N selected` (several).
- Opening it shows a checklist; several values can still be picked (any-of matching is unchanged).
- Fandom, Tags and Genre lists have a search box at the top that narrows the list as you type
  (case-insensitive substring). Selected values stay checked when hidden by the search.
- Rating and Animation keep their single-choice behaviour and look like the other dropdowns.

## Non-goals
Filtering rules, per-type filter memory, sort, the main title search box, and Clear all stay as they are.

## Approaches
1. **Multi-select dropdowns with checklists (picked).** Matches what the user asked for and keeps
   "Reading or Caught Up" possible.
2. Single-select native `<select>`s: simplest, but loses multi-select, which the existing filters support.
3. Keep chips, add a search box per group: still a wall of controls; not what was asked.
User approved approach 1, with search on Fandom, Tags and Genre (tags are as long a list as fandoms).

## Design
- Shared pure helpers (unit-tested in each app, same behaviour):
  - `filterSummary(selected: values) → 'Any' | value | 'N selected'`
  - `matchOptions(options, query) → options containing query, case-insensitive; all when query blank`
- **Web:** one row of dropdown buttons (`Status: Any ▾`) above the table, next to the title search and Clear.
  Clicking opens a popover with the checklist (with a search input for label filters); click outside or Escape
  closes it; only one popover open at a time. Rating and Animation become the same button style with a
  single-choice list. Built as a small reusable `FilterDropdown.vue`; no new dependencies.
- **Mobile:** the filter sheet becomes a short list of rows (`Fandom` / `Any ›`). Tapping a row opens a
  second bottom sheet (or pushed page) with the checklist and, for label filters, a search field at the top;
  Rating and Animation open a single-choice list. Clear and Done stay in the main sheet header; the badge
  count is unchanged.

## Left to the builder
Exact styling (use the existing design system / `AppColors`, `AppTypography`), popover positioning, and
whether mobile uses a nested sheet or a pushed page.
