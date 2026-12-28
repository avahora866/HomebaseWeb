export type MediaTypeKey =
  | 'FANFICTION' | 'WEB_NOVEL' | 'NOVEL' | 'MANGA' | 'COMIC' | 'PODCAST' | 'MOVIE' | 'TV_SHOW'

export type FieldInput =
  | 'text' | 'longtext' | 'url' | 'number' | 'rating' | 'status' | 'publicationStatus'
  | 'kind' | 'boolean' | 'date' | 'labels'

export interface FieldInfo {
  key: string
  label: string
  input: FieldInput
}

export interface MediaTypeInfo {
  type: MediaTypeKey
  label: string
  addBy: string
  todoStatus: string
  statuses: string[]
  publicationStatuses: string[]
  kinds: string[]
  wholeStarsOnly: boolean
  hasCaughtUp: boolean
  parentKind: string | null
  childKind: string | null
  fields: FieldInfo[]
  readOnly: FieldInfo[]
  filters: string[]
  sorts: string[]
  /** Chapters at which a Waiting item becomes Ready; null (or absent on an older backend) if the type has neither. */
  readyChapters?: number | null
}

export interface ChildSummary {
  id: number
  name: string | null
  status: string | null
  total: number | null
  currentProgress: number | null
}

/** Mirrors the backend MediaItemView. Dates are "YYYY-MM-DD" strings; rating is a JSON number. */
export interface MediaItem {
  id: number
  mediaType: MediaTypeKey
  name: string | null
  status: string | null
  publicationStatus: string | null
  rating: number | null
  summary: string | null
  link: string | null
  comickLink: string | null
  imdb: string | null
  isbn: string | null
  publisher: string | null
  total: number | null
  currentProgress: number | null
  lengthMinutes: number | null
  animated: boolean | null
  kind: string | null
  parentId: number | null
  lastUpdated: string | null
  logDate: string | null
  authors: string[] | null
  fandoms: string[] | null
  tags: string[] | null
  genres: string[] | null
  series: string[] | null
  formats: string[] | null
  children: ChildSummary[] | null
}

export interface MediaFilters {
  search: string
  /** Keys: status, publicationStatus, kind. */
  options: Record<string, string[]>
  /** Keys: fandoms, tags, genres. */
  labels: Record<string, string[]>
  minRating: number | 'unrated' | null
  animated: 'all' | 'animated' | 'live'
}

export function emptyFilters(): MediaFilters {
  return { search: '', options: {}, labels: {}, minRating: null, animated: 'all' }
}

/** The last media update run (GET /media/update-runs/latest). */
export interface UpdateRun {
  status: 'none' | 'requested' | 'queued' | 'in_progress' | 'completed'
  conclusion: string | null
  /** 'ALL', a media type, or null for runs from before runs named their type. */
  type: MediaTypeKey | 'ALL' | null
  startedAt: string | null
  finishedAt: string | null
  url: string | null
}
