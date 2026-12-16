import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMediaStore, type MediaApi } from '../store'
import type { MediaItem, MediaTypeKey } from '../types'

function item(id: number, mediaType: MediaTypeKey = 'FANFICTION', name = `n${id}`): MediaItem {
  return { id, mediaType, name } as MediaItem
}

function fakeApi(over: Partial<MediaApi> = {}): MediaApi {
  return {
    getMediaTypes: vi.fn().mockResolvedValue([]),
    listItems: vi.fn().mockResolvedValue([]),
    listUpdated: vi.fn().mockResolvedValue([]),
    ...over,
  }
}

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

describe('media store', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('loadTypes loads once', async () => {
    const api = fakeApi({ getMediaTypes: vi.fn().mockResolvedValue([{ type: 'MOVIE' }]) })
    const store = createMediaStore(api)
    await store.loadTypes()
    await store.loadTypes()
    expect(api.getMediaTypes).toHaveBeenCalledTimes(1)
    expect(store.typeInfo('MOVIE')?.type).toBe('MOVIE')
    expect(store.typeInfo('MANGA')).toBeUndefined()
  })

  it('loadItems caches unless forced', async () => {
    const api = fakeApi({ listItems: vi.fn().mockResolvedValue([item(1)]) })
    const store = createMediaStore(api)
    await store.loadItems('FANFICTION')
    await store.loadItems('FANFICTION')
    expect(api.listItems).toHaveBeenCalledTimes(1)
    await store.loadItems('FANFICTION', true)
    expect(api.listItems).toHaveBeenCalledTimes(2)
    expect(store.itemsByType.FANFICTION).toEqual([item(1)])
  })

  it('sets waking after 5s of a pending request and clears it on settle', async () => {
    const d = deferred<MediaItem[]>()
    const store = createMediaStore(fakeApi({ listItems: vi.fn().mockReturnValue(d.promise) }))
    const p = store.loadItems('MOVIE')
    expect(store.loading).toBe(true)
    await vi.advanceTimersByTimeAsync(4999)
    expect(store.waking).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(store.waking).toBe(true)
    d.resolve([item(1, 'MOVIE')])
    await p
    expect(store.waking).toBe(false)
    expect(store.loading).toBe(false)
  })

  it('ignores a stale response for the same type', async () => {
    const slow = deferred<MediaItem[]>()
    const fast = deferred<MediaItem[]>()
    const listItems = vi.fn().mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise)
    const store = createMediaStore(fakeApi({ listItems }))
    const first = store.loadItems('FANFICTION')
    const second = store.loadItems('FANFICTION', true)
    fast.resolve([item(2)])
    await second
    slow.resolve([item(1)])
    await first
    expect(store.itemsByType.FANFICTION).toEqual([item(2)])
    expect(store.loading).toBe(false)
  })

  it('sets error and keeps the cache on failure', async () => {
    const listItems = vi.fn().mockResolvedValueOnce([item(1)]).mockRejectedValueOnce(new Error('boom'))
    const store = createMediaStore(fakeApi({ listItems }))
    await store.loadItems('FANFICTION')
    await store.loadItems('FANFICTION', true)
    expect(store.error).toBe('boom')
    expect(store.itemsByType.FANFICTION).toEqual([item(1)])
    expect(store.loading).toBe(false)
    expect(store.waking).toBe(false)
  })

  it('replaceItem, removeItem and addItem edit the right list', async () => {
    const listItems = vi.fn(async (type: MediaTypeKey) =>
      type === 'MOVIE' ? [item(3, 'MOVIE')] : [item(1), item(2)])
    const store = createMediaStore(fakeApi({ listItems }))
    await store.loadItems('FANFICTION')
    await store.loadItems('MOVIE')
    store.addItem(item(4))
    store.replaceItem(item(2, 'FANFICTION', 'changed'))
    expect(store.itemsByType.FANFICTION?.map((i) => i.name)).toEqual(['n1', 'changed', 'n4'])
    store.removeItem('FANFICTION', 1)
    expect(store.itemsByType.FANFICTION?.map((i) => i.id)).toEqual([2, 4])
    expect(store.itemsByType.MOVIE?.map((i) => i.id)).toEqual([3])
  })

  it('addItem on an uncached type leaves it uncached', () => {
    const store = createMediaStore(fakeApi())
    store.addItem(item(1))
    expect(store.itemsByType.FANFICTION).toBeUndefined()
  })

  it('keeps each type\'s list separate when responses interleave', async () => {
    const fan = deferred<MediaItem[]>()
    const listItems = vi.fn((type: MediaTypeKey) =>
      type === 'FANFICTION' ? fan.promise : Promise.resolve([item(9, 'MOVIE')]))
    const store = createMediaStore(fakeApi({ listItems }))
    const first = store.loadItems('FANFICTION')
    await store.loadItems('MOVIE')
    fan.resolve([item(1)])
    await first
    expect(store.itemsByType.FANFICTION).toEqual([item(1)])
    expect(store.itemsByType.MOVIE).toEqual([item(9, 'MOVIE')])
  })

  it('a successful loadTypes clears an earlier error', async () => {
    const getMediaTypes = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce([])
    const store = createMediaStore(fakeApi({ getMediaTypes }))
    await store.loadTypes()
    expect(store.error).toBe('down')
    await store.loadTypes()
    expect(store.error).toBeNull()
  })

  it('loadTypes sets loading, then waking after 5s, and clears both on success', async () => {
    const d = deferred<never[]>()
    const store = createMediaStore(fakeApi({ getMediaTypes: vi.fn().mockReturnValue(d.promise) }))
    const p = store.loadTypes()
    expect(store.loading).toBe(true)
    expect(store.waking).toBe(false)
    vi.advanceTimersByTime(5000)
    expect(store.waking).toBe(true)
    d.resolve([])
    await p
    expect(store.loading).toBe(false)
    expect(store.waking).toBe(false)
  })

  it('loadTypes clears loading and waking on failure and sets the error', async () => {
    const d = deferred<never[]>()
    const store = createMediaStore(fakeApi({ getMediaTypes: vi.fn().mockReturnValue(d.promise) }))
    const p = store.loadTypes()
    vi.advanceTimersByTime(5000)
    expect(store.waking).toBe(true)
    d.reject(new Error('down'))
    await p
    expect(store.loading).toBe(false)
    expect(store.waking).toBe(false)
    expect(store.error).toBe('down')
  })

  describe('updated list', () => {
    const upd = (id: number, type: MediaTypeKey = 'FANFICTION') => ({ ...item(id, type), status: 'Updated' }) as MediaItem

    it('loads every type at once and keeps the last answer', async () => {
      const first = deferred<MediaItem[]>()
      const api = fakeApi({ listUpdated: vi.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce([upd(2)]) })
      const store = createMediaStore(api)
      const a = store.loadUpdated()
      await store.loadUpdated()
      first.resolve([upd(1)])
      await a
      expect(store.updated?.map((i) => i.id)).toEqual([2])
      expect(store.updatedError).toBeNull()
    })

    it('a failure keeps the old list and says why', async () => {
      const api = fakeApi({ listUpdated: vi.fn().mockResolvedValueOnce([upd(1)]).mockRejectedValueOnce(new Error("Couldn't reach Homebase")) })
      const store = createMediaStore(api)
      await store.loadUpdated()
      await store.loadUpdated()
      expect(store.updated?.map((i) => i.id)).toEqual([1])
      expect(store.updatedError).toBe("Couldn't reach Homebase")
    })

    it('edits keep it in step: caught up leaves, newly updated joins, deleted leaves', async () => {
      const api = fakeApi({ listUpdated: vi.fn().mockResolvedValue([upd(1), upd(2, 'MANGA')]) })
      const store = createMediaStore(api)
      await store.loadUpdated()

      store.replaceItem({ ...upd(1), status: 'Caught Up' })
      expect(store.updated?.map((i) => i.id)).toEqual([2])

      store.replaceItem({ ...upd(2, 'MANGA'), name: 'renamed' })
      expect(store.updated?.[0]?.name).toBe('renamed')

      store.replaceItem(upd(3))
      expect(store.updated?.map((i) => i.id)).toEqual([2, 3])

      store.removeItem('MANGA', 2)
      expect(store.updated?.map((i) => i.id)).toEqual([3])
    })
  })
})
