import { describe, expect, it, vi } from 'vitest'
import { createYouTubeStore, type YouTubeApi } from '../store'
import { setupNotice } from '../logic'
import type { Playlist, PlaylistVideos } from '../types'

function fakeApi(over: Partial<YouTubeApi> = {}): YouTubeApi {
  return {
    listPlaylists: vi.fn().mockResolvedValue([]),
    listVideos: vi.fn().mockResolvedValue({ videos: [], missing: 0 }),
    uploadWatchLater: vi.fn().mockResolvedValue({ saved: 1, duplicates: 0, invalid: [] }),
    ...over,
  }
}

function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((res) => { resolve = res })
  return { promise, resolve }
}

const wl: Playlist = { id: 'watch-later', title: 'Watch Later', description: '', thumbnailUrl: null, itemCount: 2, area: null, topic: null, displayTitle: 'Watch Later', notice: null }
const one = (id: string): PlaylistVideos => ({ videos: [{ id } as PlaylistVideos['videos'][number]], missing: 0 })

describe('youtube store', () => {
  it('loads playlists and passes refresh', async () => {
    const api = fakeApi({ listPlaylists: vi.fn().mockResolvedValue([wl]) })
    const store = createYouTubeStore(api)
    await store.loadPlaylists(true)
    expect(api.listPlaylists).toHaveBeenCalledWith(true)
    expect(store.state.playlists).toEqual([wl])
    expect(store.state.playlistsError).toBeNull()
  })

  it('a failed reload keeps the old list and shows why', async () => {
    const api = fakeApi({ listPlaylists: vi.fn().mockResolvedValueOnce([wl]).mockRejectedValueOnce(new Error('Server is down')) })
    const store = createYouTubeStore(api)
    await store.loadPlaylists()
    await store.loadPlaylists(true)
    expect(store.state.playlists).toEqual([wl])
    expect(store.state.playlistsError).toBe('Server is down')
  })

  it('a slow playlist finishing after the next one opened never shows over it', async () => {
    const a = deferred<PlaylistVideos>()
    const b = deferred<PlaylistVideos>()
    const api = fakeApi({ listVideos: vi.fn((id: string) => (id === 'a' ? a.promise : b.promise)) })
    const store = createYouTubeStore(api)
    const pa = store.openPlaylist('a')
    const pb = store.openPlaylist('b')
    b.resolve(one('vb'))
    await pb
    a.resolve(one('va'))
    await pa
    expect(store.state.selectedId).toBe('b')
    expect(store.state.videosLoading).toBe(false)
    expect(store.state.videosById.b?.videos[0]?.id).toBe('vb')
  })

  it('opening a cached playlist does not ask again unless refreshing', async () => {
    const api = fakeApi()
    const store = createYouTubeStore(api)
    await store.openPlaylist('x')
    await store.openPlaylist('x')
    await store.openPlaylist('x', true)
    expect(api.listVideos).toHaveBeenCalledTimes(2)
    expect(api.listVideos).toHaveBeenLastCalledWith('x', true)
  })

  it('a failed playlist shows its error', async () => {
    const api = fakeApi({ listVideos: vi.fn().mockRejectedValue(new Error('Set APP_YOUTUBE_API_KEY')) })
    const store = createYouTubeStore(api)
    await store.openPlaylist('watch-later')
    expect(store.state.videosError).toBe('Set APP_YOUTUBE_API_KEY')
  })

  it('upload reloads playlists and forgets the cached Watch Later', async () => {
    const api = fakeApi()
    const store = createYouTubeStore(api)
    await store.openPlaylist('watch-later')
    const result = await store.upload(['sW9PM9eO-s4'])
    expect(result.saved).toBe(1)
    expect(api.uploadWatchLater).toHaveBeenCalledWith(['sW9PM9eO-s4'])
    expect(api.listPlaylists).toHaveBeenCalled()
    expect(store.state.videosById['watch-later']).toBeUndefined()
  })

  it('keeps the playlist filters while a playlist is open and after going back', async () => {
    const store = createYouTubeStore(fakeApi())
    store.state.playlistFilters.area = 'Money'
    store.state.playlistFilters.search = 'sto'
    await store.openPlaylist('P1')
    store.closePlaylist()
    expect(store.state.playlistFilters).toEqual({ search: 'sto', area: 'Money', topic: '' })
  })

  it('exposes the setup notice Homebase puts on Watch Later', async () => {
    const api = fakeApi({ listPlaylists: vi.fn().mockResolvedValue([{ ...wl, notice: 'Set APP_YOUTUBE_API_KEY' }]) })
    const store = createYouTubeStore(api)
    await store.loadPlaylists()
    expect(setupNotice(store.state.playlists ?? [])).toBe('Set APP_YOUTUBE_API_KEY')
    expect(setupNotice([wl])).toBeNull()
  })
})
