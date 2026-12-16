import type { LengthFilter, Playlist, PlaylistFilters, Video, VideoFilters, VideoSort } from './types'

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

/** Homebase's "YouTube isn't set up" message, carried on Watch Later; null when set up. */
export function setupNotice(playlists: Playlist[]): string | null {
  return playlists.find((p) => p.notice)?.notice ?? null
}

/** Zettle areas, A–Z, each once. */
export function areasOf(playlists: Playlist[]): string[] {
  return [...new Set(playlists.flatMap((p) => (p.area ? [p.area] : [])))].sort(byName)
}

/** Zettle topics, A–Z, limited to `area` when one is chosen. */
export function topicsOf(playlists: Playlist[], area: string): string[] {
  return [...new Set(playlists.flatMap((p) => (p.topic && (!area || p.area === area) ? [p.topic] : [])))].sort(byName)
}

/** Search on the display title; choosing an area or topic hides playlists that aren't Zettle ones. */
export function filterPlaylists(playlists: Playlist[], f: PlaylistFilters): Playlist[] {
  const q = f.search.trim().toLowerCase()
  return playlists.filter((p) => {
    if (q && !p.displayTitle.toLowerCase().includes(q)) return false
    if (f.area && p.area !== f.area) return false
    if (f.topic && p.topic !== f.topic) return false
    return true
  })
}

function matchesLength(seconds: number | null, length: LengthFilter): boolean {
  if (!length) return true
  if (seconds === null) return false
  const minutes = seconds / 60
  if (length === 'short') return minutes < 10
  if (length === 'medium') return minutes >= 10 && minutes <= 30
  return minutes > 30
}

/** Search on title or channel, plus the length bucket. */
export function filterVideos(videos: Video[], f: VideoFilters): Video[] {
  const q = f.search.trim().toLowerCase()
  return videos.filter((v) =>
    (!q || v.title.toLowerCase().includes(q) || v.channelTitle.toLowerCase().includes(q))
    && matchesLength(v.durationSeconds, f.length))
}

/** A sorted copy: title A–Z, or shortest first with unknown lengths last; '' keeps playlist order. */
export function sortVideos(videos: Video[], sort: VideoSort): Video[] {
  const copy = [...videos]
  if (sort === 'title') copy.sort((a, b) => byName(a.title, b.title))
  if (sort === 'length') {
    copy.sort((a, b) => (a.durationSeconds ?? Number.POSITIVE_INFINITY) - (b.durationSeconds ?? Number.POSITIVE_INFINITY))
  }
  return copy
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export function formatCount(n: number | null): string {
  if (n === null) return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(n)
}

export function pickRandom<T>(items: T[], rand: () => number = Math.random): T | null {
  if (items.length === 0) return null
  return items[Math.min(items.length - 1, Math.floor(rand() * items.length))] ?? null
}

/** The Watch Later file's contents: a JSON list of video IDs. */
export function parseWatchLaterFile(text: string): string[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = null
  }
  if (!Array.isArray(parsed) || !parsed.every((e) => typeof e === 'string')) {
    throw new Error('The file must be a JSON list of video IDs')
  }
  return parsed
}
