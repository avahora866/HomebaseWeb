import { describe, expect, it } from 'vitest'
import { buildPatch, deleteConfirmText, displayName, filterItems, filterSummary, isRunActive, matchOptions, runSummary, labelOptions, nextProgress, ratingSteps, readyFirst, readyMessage, sortItems, starValue, waitingProgress, withItem } from '../logic'
import { emptyFilters, type FieldInfo, type MediaItem, type UpdateRun } from '../types'

let nextId = 1
function item(overrides: Partial<MediaItem> = {}): MediaItem {
  return {
    id: nextId++, mediaType: 'FANFICTION', name: 'Untitled', status: null, publicationStatus: null,
    rating: null, summary: null, link: null, comickLink: null, imdb: null, isbn: null, publisher: null,
    total: null, currentProgress: null, lengthMinutes: null, animated: null, kind: null, parentId: null,
    lastUpdated: null, logDate: null, authors: [], fandoms: [], tags: [], genres: [], series: [],
    formats: [], children: null, ...overrides,
  }
}

describe('filterItems', () => {
  it('hides children', () => {
    const top = item(), child = item({ parentId: top.id })
    expect(filterItems([top, child], emptyFilters())).toEqual([top])
  })
  it('searches names case-insensitively', () => {
    const a = item({ name: "The Dragon's Fic" }), b = item({ name: 'Other' }), c = item({ name: null })
    expect(filterItems([a, b, c], { ...emptyFilters(), search: 'dragon' })).toEqual([a])
  })
  it('matches any selected option', () => {
    const a = item({ status: 'Caught Up' }), b = item({ status: 'Updated' }), c = item({ status: 'TBR' })
    const f = { ...emptyFilters(), options: { status: ['Caught Up', 'Updated'] } }
    expect(filterItems([a, b, c], f)).toEqual([a, b])
  })
  it('matches any selected label', () => {
    const a = item({ fandoms: ['Bleach', 'Naruto'] }), b = item({ fandoms: [] }), c = item({ fandoms: null })
    const f = { ...emptyFilters(), labels: { fandoms: ['Naruto'] } }
    expect(filterItems([a, b, c], f)).toEqual([a])
  })
  it('filters by minimum rating', () => {
    const items = [3.5, 4, 4.5, null].map(rating => item({ rating }))
    expect(filterItems(items, { ...emptyFilters(), minRating: 4 })).toEqual([items[1], items[2]])
  })
  it('keeps only unrated for unrated', () => {
    const items = [3.5, null].map(rating => item({ rating }))
    expect(filterItems(items, { ...emptyFilters(), minRating: 'unrated' })).toEqual([items[1]])
  })
  it('filters live action', () => {
    const a = item({ animated: true }), b = item({ animated: false }), c = item({ animated: null })
    expect(filterItems([a, b, c], { ...emptyFilters(), animated: 'live' })).toEqual([b])
    expect(filterItems([a, b, c], { ...emptyFilters(), animated: 'animated' })).toEqual([a])
  })
  it('ANDs filters together', () => {
    const a = item({ status: 'TBR', rating: 5 }), b = item({ status: 'TBR', rating: 2 }), c = item({ status: 'Done', rating: 5 })
    const f = { ...emptyFilters(), options: { status: ['TBR'] }, minRating: 4 }
    expect(filterItems([a, b, c], f)).toEqual([a])
  })
})

describe('sortItems', () => {
  it('sorts by name case-insensitively, null last', () => {
    const items = [item({ name: 'b' }), item({ name: null }), item({ name: 'A' })]
    expect(sortItems(items, 'name').map(i => i.name)).toEqual(['A', 'b', null])
  })
  it('sorts by rating high to low, null last', () => {
    const items = [item({ rating: 3 }), item({ rating: null }), item({ rating: 5 })]
    expect(sortItems(items, 'rating').map(i => i.rating)).toEqual([5, 3, null])
  })
  it('sorts by logDate newest first, null last', () => {
    const items = [item({ logDate: '2024-01-01' }), item({ logDate: null }), item({ logDate: '2025-06-01' })]
    expect(sortItems(items, 'logDate').map(i => i.logDate)).toEqual(['2025-06-01', '2024-01-01', null])
  })
  it('does not mutate the input', () => {
    const items = [item({ name: 'b' }), item({ name: 'a' })]
    const copy = [...items]
    sortItems(items, 'name')
    expect(items).toEqual(copy)
  })
})

describe('labelOptions', () => {
  it('returns distinct sorted top-level labels', () => {
    const top = item({ fandoms: ['b', 'A'] }), top2 = item({ fandoms: ['b', 'c'] }), nul = item({ fandoms: null })
    const child = item({ parentId: top.id, fandoms: ['Z'] })
    expect(labelOptions([top, top2, nul, child], 'fandoms')).toEqual(['A', 'b', 'c'])
  })
})

describe('buildPatch', () => {
  const fields: FieldInfo[] = [
    { key: 'name', label: 'Name', input: 'text' },
    { key: 'summary', label: 'Summary', input: 'longtext' },
    { key: 'rating', label: 'Rating', input: 'rating' },
    { key: 'tags', label: 'Tags', input: 'labels' },
    { key: 'total', label: 'Total', input: 'number' },
  ]
  const original = item({ name: 'N', summary: 'S', rating: 4, tags: ['a', 'b'], total: 3 })
  const same = () => ({ name: 'N', summary: 'S', rating: 4, tags: ['a', 'b'], total: 3 })

  it('is empty when unchanged', () => expect(buildPatch(original, same(), fields)).toEqual({}))
  it('includes a changed name', () => expect(buildPatch(original, { ...same(), name: 'M' }, fields)).toEqual({ name: 'M' }))
  it('nulls a cleared summary', () => expect(buildPatch(original, { ...same(), summary: '' }, fields)).toEqual({ summary: null }))
  it('nulls a cleared rating', () => expect(buildPatch(original, { ...same(), rating: null }, fields)).toEqual({ rating: null }))
  it('compares labels as sets', () => expect(buildPatch(original, { ...same(), tags: ['b', 'a'] }, fields)).toEqual({}))
  it('sends an emptied label list as []', () => expect(buildPatch(original, { ...same(), tags: [] }, fields)).toEqual({ tags: [] }))
  it('ignores keys not in fields', () => expect(buildPatch(original, { ...same(), logDate: '2025-01-01' }, fields)).toEqual({}))
  it('skips fields absent from edited', () => expect(buildPatch(original, {}, fields)).toEqual({}))
  it('skips unparseable numbers', () => expect(buildPatch(original, { ...same(), total: 'abc' }, fields)).toEqual({}))
  it('converts number strings', () => expect(buildPatch(original, { ...same(), total: '12' }, fields)).toEqual({ total: 12 }))
})

describe('ratingSteps', () => {
  it('whole stars', () => expect(ratingSteps(true)).toEqual([0, 1, 2, 3, 4, 5]))
  it('half stars', () => {
    const s = ratingSteps(false)
    expect(s).toHaveLength(11)
    expect(s).toContain(3.5)
  })
})

describe('nextProgress', () => {
  it('handles null, floor and increment', () => {
    expect(nextProgress(null, 1)).toBe(1)
    expect(nextProgress(0, -1)).toBe(0)
    expect(nextProgress(12, 1)).toBe(13)
  })
})

describe('withItem', () => {
  it('replaces by id, keeping order', () => {
    const a = item({ name: 'a' }), b = item({ name: 'b' })
    const updated = { ...b, name: 'B2' }
    const out = withItem([a, b], updated)
    expect(out).toEqual([a, updated])
    expect(out).not.toBe([a, b])
  })
})

describe('starValue', () => {
  it('gives half steps on the left half', () => {
    expect(starValue(3, true, false)).toBe(2.5)
    expect(starValue(3, false, false)).toBe(3)
  })
  it('stays whole when half stars are off', () => {
    expect(starValue(3, true, true)).toBe(3)
  })
})

describe('deleteConfirmText', () => {
  it('asks plainly without children', () => {
    expect(deleteConfirmText(item({ name: 'Dune' }), null)).toBe('Delete "Dune"?')
    expect(deleteConfirmText(item({ name: 'Dune', children: [] }), 'Season')).toBe('Delete "Dune"?')
  })
  it('names how many children go too', () => {
    const kids = [1, 2].map((id) => ({ id, name: null, status: null, total: null, currentProgress: null }))
    expect(deleteConfirmText(item({ name: 'Show', children: kids }), 'Season'))
      .toBe('Delete "Show"? Its 2 seasons will be deleted too.')
    expect(deleteConfirmText(item({ name: 'Show', children: kids.slice(0, 1) }), 'Issue'))
      .toBe('Delete "Show"? Its 1 issue will be deleted too.')
  })
})

describe('displayName', () => {
  it('prefers the name, then link, then isbn', () => {
    expect(displayName(item({ name: 'A', link: 'http://x' }))).toBe('A')
    expect(displayName(item({ name: null, link: 'http://x', isbn: '1' }))).toBe('http://x')
    expect(displayName(item({ name: null, link: null, isbn: '978' }))).toBe('978')
    expect(displayName(item({ name: null }))).toBeNull()
  })
})

describe('filterSummary', () => {
  it('says Any, the value, or how many', () => {
    expect(filterSummary([])).toBe('Any')
    expect(filterSummary(['Naruto'])).toBe('Naruto')
    expect(filterSummary(['A', 'B'])).toBe('2 selected')
  })
})

describe('matchOptions', () => {
  const opts = ['Naruto', 'Bleach', 'One Piece']
  it('returns everything for a blank query', () => {
    expect(matchOptions(opts, '')).toEqual(opts)
    expect(matchOptions(opts, '  ')).toEqual(opts)
  })
  it('matches any part of a name, ignoring case, in order', () => {
    expect(matchOptions(opts, 'nar')).toEqual(['Naruto'])
    expect(matchOptions(opts, 'E')).toEqual(['Bleach', 'One Piece'])
    expect(matchOptions(opts, 'zzz')).toEqual([])
  })
})

describe('runSummary', () => {
  const now = new Date('2026-12-13T12:00:00Z')
  const labels = { MANGA: 'Manga' } as Record<string, string>
  const run = (over: Partial<UpdateRun>): UpdateRun => ({
    status: 'completed', conclusion: 'success', type: 'ALL', startedAt: '2026-12-13T10:31:00Z',
    finishedAt: '2026-12-13T10:42:00Z', url: 'u', ...over,
  })

  it('describes each state with the type and time', () => {
    expect(runSummary(run({}), labels, now, 'UTC')).toBe('All types · finished 10:42')
    expect(runSummary(run({ conclusion: 'failure', type: 'MANGA' }), labels, now, 'UTC')).toBe('Manga · failed 10:42')
    expect(runSummary(run({ conclusion: 'cancelled' }), labels, now, 'UTC')).toBe('All types · cancelled 10:42')
    expect(runSummary(run({ status: 'in_progress', finishedAt: null }), labels, now, 'UTC')).toBe('All types · running since 10:31')
    expect(runSummary(run({ status: 'queued' }), labels, now, 'UTC')).toBe('All types · queued')
    expect(runSummary(run({ status: 'requested' }), labels, now, 'UTC')).toBe('All types · starting…')
  })

  it('adds the date for other days and copes with unknown types and no runs', () => {
    expect(runSummary(run({ finishedAt: '2026-12-08T02:40:00Z' }), labels, now, 'UTC')).toBe('All types · finished 8 Dec 02:40')
    expect(runSummary(run({ type: null }), labels, now, 'UTC')).toBe('Update · finished 10:42')
    expect(runSummary(run({ status: 'none' }), labels, now, 'UTC')).toBe('No updates run yet')
    expect(runSummary(run({ conclusion: 'timed_out' }), labels, now, 'UTC')).toBe('All types · timed out 10:42')
    expect(runSummary(run({ conclusion: null }), labels, now, 'UTC')).toBe('All types · finished 10:42')
  })

  it('knows which states are still going', () => {
    expect(['none', 'requested', 'queued', 'in_progress', 'completed'].map((s) => isRunActive(run({ status: s as UpdateRun['status'] }))))
      .toEqual([false, true, true, true, false])
  })
})

describe('waiting and ready', () => {
  it('puts ready items first and keeps the rest in order', () => {
    const items = [item({ status: 'TBR' }), item({ status: 'Ready' }), item({ status: null }), item({ status: 'Ready' })]
    expect(readyFirst(items)).toEqual([items[1], items[3], items[0], items[2]])
  })
  it('words the banner for one and for many', () => {
    expect(readyMessage(1)).toBe('1 story is ready to read')
    expect(readyMessage(2)).toBe('2 stories are ready to read')
  })
  it('measures a waiting item against the threshold', () => {
    expect(waitingProgress(item({ status: 'Waiting', total: 38 }), 50)).toEqual({ text: '38 / 50', percent: 76 })
    expect(waitingProgress(item({ status: 'Waiting', total: null }), 50)).toEqual({ text: '— / 50', percent: 0 })
    expect(waitingProgress(item({ status: 'Waiting', total: 60 }), 50)?.percent).toBe(100)
  })
  it('has no waiting progress for other statuses or without a threshold', () => {
    expect(waitingProgress(item({ status: 'TBR', total: 38 }), 50)).toBeNull()
    expect(waitingProgress(item({ status: 'Waiting', total: 38 }), undefined)).toBeNull()
  })
})
