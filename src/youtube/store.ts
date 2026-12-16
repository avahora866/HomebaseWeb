import { reactive } from 'vue'
import * as realApi from './api'
import { WATCH_LATER, type Playlist, type PlaylistFilters, type PlaylistVideos, type UploadResult } from './types'

export type YouTubeApi = Pick<typeof realApi, 'listPlaylists' | 'listVideos' | 'uploadWatchLater'>

interface YouTubeState {
  /** Null until first loaded. */
  playlists: Playlist[] | null
  playlistsLoading: boolean
  playlistsError: string | null
  videosById: Record<string, PlaylistVideos>
  videosLoading: boolean
  videosError: string | null
  /** The open playlist, or null on the grid. */
  selectedId: string | null
  /** The grid's search and Zettle filters; kept here so they survive opening a playlist. */
  playlistFilters: PlaylistFilters
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function createYouTubeStore(api: YouTubeApi = realApi) {
  const state = reactive<YouTubeState>({
    playlists: null,
    playlistsLoading: false,
    playlistsError: null,
    videosById: {},
    videosLoading: false,
    videosError: null,
    selectedId: null,
    playlistFilters: { search: '', area: '', topic: '' },
  })
  let playlistsRequest = 0
  let videosRequest = 0

  /** A failure keeps the list already shown. */
  async function loadPlaylists(refresh = false): Promise<void> {
    const seq = ++playlistsRequest
    state.playlistsLoading = true
    try {
      const playlists = await api.listPlaylists(refresh)
      if (seq !== playlistsRequest) return
      state.playlists = playlists
      state.playlistsError = null
    } catch (e) {
      if (seq === playlistsRequest) state.playlistsError = message(e)
    } finally {
      if (seq === playlistsRequest) state.playlistsLoading = false
    }
  }

  /** Opens a playlist, loading its videos unless already loaded; only the latest open may update the view. */
  async function openPlaylist(id: string, refresh = false): Promise<void> {
    const seq = ++videosRequest
    state.selectedId = id
    state.videosError = null
    if (!refresh && state.videosById[id]) {
      state.videosLoading = false
      return
    }
    state.videosLoading = true
    try {
      const videos = await api.listVideos(id, refresh)
      if (seq !== videosRequest) return
      state.videosById[id] = videos
    } catch (e) {
      if (seq === videosRequest) state.videosError = message(e)
    } finally {
      if (seq === videosRequest) state.videosLoading = false
    }
  }

  function closePlaylist(): void {
    videosRequest++
    state.selectedId = null
    state.videosLoading = false
    state.videosError = null
  }

  async function upload(ids: string[]): Promise<UploadResult> {
    const result = await api.uploadWatchLater(ids)
    delete state.videosById[WATCH_LATER]
    await loadPlaylists()
    return result
  }

  return { state, loadPlaylists, openPlaylist, closePlaylist, upload }
}

export type YouTubeStore = ReturnType<typeof createYouTubeStore>

let defaultStore: YouTubeStore | undefined

export function useYouTubeStore(): YouTubeStore {
  return (defaultStore ??= createYouTubeStore())
}
