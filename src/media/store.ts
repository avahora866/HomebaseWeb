import { reactive } from 'vue'
import * as realApi from './api'
import { withItem } from './logic'
import type { MediaFilters, MediaItem, MediaTypeInfo, MediaTypeKey } from './types'

export type MediaApi = Pick<typeof realApi, 'getMediaTypes' | 'listItems'>

const WAKING_DELAY_MS = 5000

interface MediaState {
  types: MediaTypeInfo[]
  itemsByType: Partial<Record<MediaTypeKey, MediaItem[]>>
  loading: boolean
  waking: boolean
  error: string | null
  filtersByType: Partial<Record<MediaTypeKey, MediaFilters>>
}

export function createMediaStore(api: MediaApi = realApi) {
  const state = reactive<MediaState>({
    types: [],
    itemsByType: {},
    loading: false,
    waking: false,
    error: null,
    filtersByType: {},
  })
  const latestRequest: Partial<Record<MediaTypeKey, number>> = {}
  let pending = 0
  let typesLoaded = false

  async function loadTypes(): Promise<void> {
    if (typesLoaded) return
    try {
      state.types = await api.getMediaTypes()
      typesLoaded = true
      state.error = null
    } catch (e) {
      state.error = e instanceof Error ? e.message : String(e)
    }
  }

  async function loadItems(type: MediaTypeKey, force = false): Promise<void> {
    if (state.itemsByType[type] && !force) return
    const seq = (latestRequest[type] ?? 0) + 1
    latestRequest[type] = seq
    pending++
    state.loading = true
    state.error = null
    const timer = setTimeout(() => { state.waking = true }, WAKING_DELAY_MS)
    try {
      const items = await api.listItems(type)
      if (latestRequest[type] === seq) state.itemsByType[type] = items
    } catch (e) {
      if (latestRequest[type] === seq) state.error = e instanceof Error ? e.message : String(e)
    } finally {
      clearTimeout(timer)
      pending--
      if (pending === 0) {
        state.loading = false
        state.waking = false
      }
    }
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

  return Object.assign(state, { loadTypes, loadItems, replaceItem, removeItem, addItem, typeInfo })
}

let defaultStore: ReturnType<typeof createMediaStore> | undefined

export function useMediaStore() {
  return (defaultStore ??= createMediaStore())
}
