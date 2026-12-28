import { reactive } from 'vue'
import * as realApi from './api'
import { withItem } from './logic'
import type { MediaFilters, MediaItem, MediaTypeInfo, MediaTypeKey } from './types'

export type MediaApi = Pick<typeof realApi, 'getMediaTypes' | 'listItems' | 'getReadyCounts'>

const WAKING_DELAY_MS = 5000

interface MediaState {
  types: MediaTypeInfo[]
  itemsByType: Partial<Record<MediaTypeKey, MediaItem[]>>
  /** From the server; `readyCount` prefers a loaded list, which also reflects edits. */
  readyCounts: Partial<Record<MediaTypeKey, number>>
  loading: boolean
  waking: boolean
  error: string | null
  filtersByType: Partial<Record<MediaTypeKey, MediaFilters>>
}

export function createMediaStore(api: MediaApi = realApi) {
  const state = reactive<MediaState>({
    types: [],
    itemsByType: {},
    readyCounts: {},
    loading: false,
    waking: false,
    error: null,
    filtersByType: {},
  })
  const latestRequest: Partial<Record<MediaTypeKey, number>> = {}
  let pending = 0
  let typesLoaded = false

  function beginRequest(): () => void {
    pending++
    state.loading = true
    const timer = setTimeout(() => { state.waking = true }, WAKING_DELAY_MS)
    return () => {
      clearTimeout(timer)
      pending--
      if (pending === 0) {
        state.loading = false
        state.waking = false
      }
    }
  }

  async function loadTypes(): Promise<void> {
    if (typesLoaded) return
    const end = beginRequest()
    try {
      state.types = await api.getMediaTypes()
      typesLoaded = true
      state.error = null
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
    } finally {
      end()
    }
  }

  function clearError(): void {
    state.error = null
  }

  async function loadItems(type: MediaTypeKey, force = false): Promise<void> {
    if (state.itemsByType[type] && !force) return
    const seq = (latestRequest[type] ?? 0) + 1
    latestRequest[type] = seq
    const end = beginRequest()
    state.error = null
    try {
      const items = await api.listItems(type)
      if (latestRequest[type] === seq) state.itemsByType[type] = items
    } catch (e) {
      if (latestRequest[type] === seq) state.error = e instanceof Error ? e.message : String(e)
    } finally {
      end()
    }
  }

  /** The counts are a hint on the type buttons, so a failure just leaves them as they were. */
  async function loadReadyCounts(): Promise<void> {
    try {
      state.readyCounts = await api.getReadyCounts()
    } catch {
      // Nothing to show.
    }
  }

  function readyCount(type: MediaTypeKey): number {
    const list = state.itemsByType[type]
    return list ? list.filter((i) => i.status === 'Ready').length : state.readyCounts[type] ?? 0
  }

  function replaceItem(item: MediaItem): void {
    const list = state.itemsByType[item.mediaType]
    if (list) state.itemsByType[item.mediaType] = withItem(list, item)
  }

  function removeItem(type: MediaTypeKey, id: number): void {
    const list = state.itemsByType[type]
    if (list) state.itemsByType[type] = list.filter((i) => i.id !== id)
  }

  function addItem(item: MediaItem): void {
    const list = state.itemsByType[item.mediaType]
    if (list) state.itemsByType[item.mediaType] = [...list, item]
  }

  function typeInfo(type: MediaTypeKey): MediaTypeInfo | undefined {
    return state.types.find((t) => t.type === type)
  }

  return Object.assign(state, { loadTypes, loadItems, loadReadyCounts, readyCount, clearError, replaceItem, removeItem, addItem, typeInfo })
}

let defaultStore: ReturnType<typeof createMediaStore> | undefined

export function useMediaStore() {
  return (defaultStore ??= createMediaStore())
}
