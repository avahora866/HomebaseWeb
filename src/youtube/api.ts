import { resolveApiBaseUrl } from '../settings/apiEnvironment'
import type { Playlist, PlaylistVideos, UploadResult } from './types'

async function request<T>(path: string, method: string, body?: unknown): Promise<T> {
  const url = `${resolveApiBaseUrl()}${path}`
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error("Couldn't reach Homebase")
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => null)
    throw new Error(detail?.message ?? detail?.detail ?? `Request to ${path} failed: ${response.status}`)
  }
  return (await response.json()) as T
}

const refreshQuery = (refresh?: boolean) => (refresh ? '?refresh=true' : '')

export function listPlaylists(refresh?: boolean): Promise<Playlist[]> {
  return request(`/youtube/playlists${refreshQuery(refresh)}`, 'GET')
}

export function listVideos(id: string, refresh?: boolean): Promise<PlaylistVideos> {
  return request(`/youtube/playlists/${encodeURIComponent(id)}/videos${refreshQuery(refresh)}`, 'GET')
}

/** Replaces the whole Watch Later list with these video IDs. */
export function uploadWatchLater(ids: string[]): Promise<UploadResult> {
  return request('/youtube/watch-later', 'PUT', ids)
}
