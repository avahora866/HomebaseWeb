import { resolveApiBaseUrl } from '../settings/apiEnvironment'
import type { MediaItem, MediaTypeInfo, MediaTypeKey, UpdateRun } from './types'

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
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export function getMediaTypes(): Promise<MediaTypeInfo[]> {
  return request('/media/types', 'GET')
}

export function listItems(type: MediaTypeKey): Promise<MediaItem[]> {
  return request(`/media/items?type=${encodeURIComponent(type)}`, 'GET')
}

/** How many items are Ready, for each type that has that status. */
export function getReadyCounts(): Promise<Partial<Record<MediaTypeKey, number>>> {
  return request('/media/items/ready-counts', 'GET')
}

export function getItem(id: number): Promise<MediaItem> {
  return request(`/media/items/${id}`, 'GET')
}

export function createItem(body: Record<string, unknown>): Promise<MediaItem> {
  return request('/media/items', 'POST', body)
}

export function patchItem(id: number, body: Record<string, unknown>): Promise<MediaItem> {
  return request(`/media/items/${id}`, 'PATCH', body)
}

export function markCaughtUp(id: number): Promise<MediaItem> {
  return request(`/media/items/${id}/caught-up`, 'POST')
}

export function deleteItem(id: number): Promise<void> {
  return request(`/media/items/${id}`, 'DELETE')
}

/** Starts the media update workflow for one type, or every type when `type` is null. */
export function startUpdateRun(type: MediaTypeKey | null): Promise<UpdateRun> {
  return request('/media/update-runs', 'POST', { type })
}

export function getLatestUpdateRun(): Promise<UpdateRun> {
  return request('/media/update-runs/latest', 'GET')
}
