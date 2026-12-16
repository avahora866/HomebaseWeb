/** A playlist as Homebase serves it; Watch Later has id `watch-later`. */
export interface Playlist {
  id: string
  title: string
  description: string
  thumbnailUrl: string | null
  itemCount: number
  /** Set only for `Zettle-<area>-<topic>` titles. */
  area: string | null
  topic: string | null
  displayTitle: string
  /** Set on Watch Later when YouTube isn't set up on Homebase. */
  notice: string | null
}

export interface Video {
  id: string
  title: string
  channelTitle: string
  description: string
  thumbnailUrl: string | null
  durationSeconds: number | null
  publishedAt: string | null
  viewCount: number | null
  likeCount: number | null
  url: string
}

export interface PlaylistVideos {
  videos: Video[]
  /** Videos in the list that YouTube no longer returns (deleted or private). */
  missing: number
}

export interface UploadResult {
  saved: number
  duplicates: number
  invalid: string[]
}

export type LengthFilter = '' | 'short' | 'medium' | 'long'
export type VideoSort = '' | 'title' | 'length'

export interface PlaylistFilters {
  search: string
  area: string
  topic: string
}

export interface VideoFilters {
  search: string
  length: LengthFilter
}

export const WATCH_LATER = 'watch-later'
