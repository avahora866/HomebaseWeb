import { reactive } from 'vue'
import * as realApi from './api'
import { withItem } from './logic'
import type { MediaFilters, MediaItem, MediaTypeInfo, MediaTypeKey } from './types'

export type MediaApi = Pick<typeof realApi, 'getMediaTypes' | 'listItems' | 'listUpdated'>

const WAKING_DELAY_MS = 5000

interface MediaState {
  types: MediaTypeInfo[]
  itemsByType: Partial<Record<MediaTypeKey, MediaItem[]>>
  loading: boolean
  waking: boolean
  error: string | null
  filtersByType: Partial<Record<MediaTypeKey, MediaFilters>>
  /** Every type's "Updated" items; null until first loaded. */
  updated: MediaItem[] | null
  updatedLoading: boolean
  updatedError: string | null
}

export function createMediaStore(api: MediaApi = realApi) {
  const state = reactive<MediaState>({
    types: [],
    itemsByType: {},
    loading: false,
    waking: false,
    error: null,
    filtersByType: {},
    updated: null,
    updatedLoading: false,
    updatedError: null,
  })
  let updatedRequest = 0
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

  async function loadUpdated(): Promise<void> {
    const seq = ++updatedRequest
    state.updatedLoading = true
    try {
      const items = await api.listUpdated()
      if (seq === updatedRequest) {
        state.updated = items
        state.updatedError = null
      }
    } catch (e) {
      if (seq === updatedRequest) state.updatedError = e instanceof Error ? e.message : String(e)
    } finally {
      if (seq === updatedRequest) state.updatedLoading = false
    }
  }

  /** Keeps the Updated list in step with an edit: an item stays only while its status is "Updated". */
  function syncUpdated(item: MediaItem): void {
    if (!state.updated) return
    const present = state.updated.some((i) => i.id === item.id)
    if (item.status === 'Updated') state.updated = present ? withItem(state.updated, item) : [...state.updated, item]
    else if (present) state.updated = state.updated.filter((i) => i.id !== item.id)
  }

  function replaceItem(item: MediaItem): void {
    const list = state.itemsByType[item.mediaType]
    if (list) state.itemsByType[item.mediaType] = withItem(list, item)
    syncUpdated(item)
  }

  function removeItem(type: MediaTypeKey, id: number): void {
    const list = state.itemsByType[type]
    if (list) state.itemsByType[type] = list.filter((i) => i.id !== id)
    if (state.updated) state.updated = state.updated.filter((i) => i.id !== id)
  }

  function addItem(item: MediaItem): void {
    const list = state.itemsByType[item.mediaType]
    if (list) state.itemsByType[item.mediaType] = [...list, item]
  }

  function typeInfo(type: MediaTypeKey): MediaTypeInfo | undefined {
    return state.types.find((t) => t.type === type)
  }

  return Object.assign(state, { loadTypes, loadItems, loadUpdated, clearError, replaceItem, removeItem, addItem, typeInfo })
}

let defaultStore: ReturnType<typeof createMediaStore> | undefined

export function useMediaStore() {
  return (defaultStore ??= createMediaStore())
}
