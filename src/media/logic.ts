import type { FieldInfo, MediaFilters, MediaItem, UpdateRun } from './types'

type Sort = 'name' | 'rating' | 'logDate'

const byText = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

export function filterItems(items: MediaItem[], f: MediaFilters): MediaItem[] {
  const search = f.search.trim().toLowerCase()
  return items.filter((item) => {
    if (item.parentId !== null) return false
    if (search && !(item.name ?? '').toLowerCase().includes(search)) return false
    for (const key of ['status', 'publicationStatus', 'kind'] as const) {
      const selected = f.options[key]
      if (selected?.length && !(item[key] !== null && selected.includes(item[key]))) return false
    }
    for (const key of ['fandoms', 'tags', 'genres'] as const) {
      const selected = f.labels[key]
      if (selected?.length && !(item[key] ?? []).some((v) => selected.includes(v))) return false
    }
    if (f.minRating === 'unrated') {
      if (item.rating !== null) return false
    } else if (f.minRating !== null) {
      if (item.rating === null || item.rating < f.minRating) return false
    }
    if (f.animated === 'animated' && item.animated !== true) return false
    if (f.animated === 'live' && item.animated !== false) return false
    return true
  })
}

export function sortItems(items: MediaItem[], sort: Sort): MediaItem[] {
  const compare = (a: MediaItem, b: MediaItem): number => {
    switch (sort) {
      case 'name':
        return byText(a.name!, b.name!)
      case 'rating':
        return b.rating! - a.rating!
      case 'logDate':
        return b.logDate! < a.logDate! ? -1 : b.logDate! > a.logDate! ? 1 : 0
    }
  }
  const valueOf = (i: MediaItem) => (sort === 'name' ? i.name : sort === 'rating' ? i.rating : i.logDate)
  return [...items].sort((a, b) => {
    const an = valueOf(a) === null, bn = valueOf(b) === null
    if (an || bn) return an === bn ? 0 : an ? 1 : -1
    return compare(a, b)
  })
}

/** Ready items first; everything else keeps its order. */
export function readyFirst(items: MediaItem[]): MediaItem[] {
  return [...items.filter((i) => i.status === 'Ready'), ...items.filter((i) => i.status !== 'Ready')]
}

export function readyMessage(count: number): string {
  return count === 1 ? '1 story is ready to read' : `${count} stories are ready to read`
}

/** How far a Waiting item is towards `readyChapters`; null when it isn't waiting. */
export function waitingProgress(
  item: MediaItem,
  readyChapters: number | null | undefined,
): { text: string; percent: number } | null {
  if (item.status !== 'Waiting' || !readyChapters) return null
  return {
    text: `${item.total ?? '—'} / ${readyChapters}`,
    percent: Math.min(100, Math.round(((item.total ?? 0) / readyChapters) * 100)),
  }
}

export function labelOptions(items: MediaItem[], key: string): string[] {
  const values = new Set<string>()
  for (const item of items) {
    if (item.parentId !== null) continue
    const labels = (item as unknown as Record<string, unknown>)[key]
    if (Array.isArray(labels)) for (const v of labels) values.add(v as string)
  }
  return [...values].sort(byText)
}

function isBlank(v: unknown): boolean {
  return v === null || v === undefined || v === ''
}

function sameSet(a: string[], b: string[]): boolean {
  const sa = new Set(a), sb = new Set(b)
  return sa.size === sb.size && [...sa].every((v) => sb.has(v))
}

export function buildPatch(
  original: MediaItem,
  edited: Record<string, unknown>,
  fields: FieldInfo[],
): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const orig = original as unknown as Record<string, unknown>
  for (const { key, input } of fields) {
    if (!(key in edited)) continue
    const before = orig[key]
    const after = edited[key]
    if (input === 'labels') {
      const next = Array.isArray(after) ? (after as string[]) : []
      if (!sameSet(Array.isArray(before) ? (before as string[]) : [], next)) patch[key] = next
    } else if (input === 'boolean') {
      const next = isBlank(after) ? null : after
      if ((before ?? null) !== next) patch[key] = next
    } else {
      const numeric = input === 'number' || input === 'rating'
      if (numeric && !isBlank(after) && !Number.isFinite(Number(after))) continue
      const next = isBlank(after) ? null : numeric ? Number(after) : after
      const prev = isBlank(before) ? null : before
      if (prev !== next) patch[key] = next
    }
  }
  return patch
}

export function ratingSteps(wholeStarsOnly: boolean): number[] {
  const step = wholeStarsOnly ? 1 : 0.5
  return Array.from({ length: 5 / step + 1 }, (_, i) => i * step)
}

export function withItem(items: MediaItem[], updated: MediaItem): MediaItem[] {
  return items.map((i) => (i.id === updated.id ? updated : i))
}

export function nextProgress(current: number | null, delta: number): number {
  return Math.max(0, (current ?? 0) + delta)
}

/** Rating for a click on star `index` (1-5); a click on the left half of a star gives the half step. */
export function starValue(index: number, onLeftHalf: boolean, wholeStarsOnly: boolean): number {
  return onLeftHalf && !wholeStarsOnly ? index - 0.5 : index
}

/** Name, or (until the weekly update fills it in) whatever the item was added by. */
export function displayName(item: MediaItem): string | null {
  return item.name || item.link || item.isbn || null
}

export function deleteConfirmText(item: MediaItem, childKind: string | null): string {
  const base = `Delete "${item.name ?? 'this item'}"?`
  const count = item.children?.length ?? 0
  if (!count || !childKind) return base
  const kind = childKind.toLowerCase()
  return `${base} Its ${count} ${count === 1 ? kind : `${kind}s`} will be deleted too.`
}

/** One-line summary of a multi-select filter: "Any", the single value, or "N selected". */
export function filterSummary(selected: string[]): string {
  if (selected.length === 0) return 'Any'
  if (selected.length === 1) return selected[0] as string
  return `${selected.length} selected`
}

/** Options containing the query anywhere, ignoring case; all of them when the query is blank. */
export function matchOptions(options: string[], query: string): string[] {
  const q = query.trim().toLowerCase()
  if (!q) return options
  return options.filter((o) => o.toLowerCase().includes(q))
}

/** Whether a run is still starting, queued or running (so worth polling). */
export function isRunActive(run: UpdateRun): boolean {
  return run.status === 'requested' || run.status === 'queued' || run.status === 'in_progress'
}

/** "Manga · finished 10:42", "All types · running since 10:31", … Older days add the date. */
export function runSummary(run: UpdateRun, labels: Record<string, string>, now = new Date(), timeZone?: string): string {
  if (run.status === 'none') return 'No updates run yet'
  const who = run.type === 'ALL' ? 'All types' : run.type ? labels[run.type] ?? run.type : 'Update'
  const at = (iso: string | null) => {
    if (!iso) return ''
    const d = new Date(iso)
    const day = (x: Date) => x.toLocaleDateString('en-GB', { timeZone })
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })
    return day(d) === day(now) ? time : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone })} ${time}`
  }
  switch (run.status) {
    case 'requested':
      return `${who} · starting…`
    case 'queued':
      return `${who} · queued`
    case 'in_progress':
      return `${who} · running since ${at(run.startedAt)}`
    default: {
      const word = !run.conclusion || run.conclusion === 'success' ? 'finished' : run.conclusion === 'failure' ? 'failed' : run.conclusion.replace(/_/g, ' ')
      return `${who} · ${word} ${at(run.finishedAt)}`
    }
  }
}
