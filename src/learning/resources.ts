import type { ActiveItem, LearningResource, ResourceStatus, ResourceType } from './types'

export const RESOURCE_TYPES: { key: ResourceType; label: string }[] = [
  { key: 'COURSE', label: 'Course' },
  { key: 'BOOK', label: 'Book' },
  { key: 'VIDEO', label: 'Video' },
  { key: 'ARTICLE', label: 'Article' },
  { key: 'OTHER', label: 'Other' },
]

export const RESOURCE_STATUSES: { key: ResourceStatus; label: string }[] = [
  { key: 'PLANNED', label: 'Planned' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'DROPPED', label: 'Dropped' },
]

export const RESOURCE_TYPE_LABEL = Object.fromEntries(RESOURCE_TYPES.map((t) => [t.key, t.label])) as Record<
  ResourceType,
  string
>
export const RESOURCE_STATUS_LABEL = Object.fromEntries(RESOURCE_STATUSES.map((s) => [s.key, s.label])) as Record<
  ResourceStatus,
  string
>
export const RESOURCE_STATUS_TAG: Record<ResourceStatus, string> = {
  PLANNED: 'tag-neutral',
  IN_PROGRESS: 'tag-accent',
  COMPLETED: 'tag-accent-2',
  DROPPED: 'tag-neutral',
}

/** "4 of 12", or null when the resource has no progress set. */
export function progressLabel(r: LearningResource): string | null {
  return r.progressCurrent !== null && r.progressTotal !== null ? `${r.progressCurrent} of ${r.progressTotal}` : null
}

export function progressPercent(r: LearningResource): number {
  if (r.progressCurrent === null || !r.progressTotal) return 0
  return Math.round((r.progressCurrent / r.progressTotal) * 100)
}

/** "Book", "Course", … for a resource; "Project" for a linked project. */
export function activeKindLabel(a: ActiveItem): string {
  return a.kind === 'PROJECT' || !a.resourceType ? 'Project' : RESOURCE_TYPE_LABEL[a.resourceType]
}

/** "Linear Algebra · Basic", or just the specialisation when it sits on the specialisation itself. */
export function activeWhere(a: ActiveItem): string {
  return a.topicName ? `${a.topicName} · ${a.specialisationName}` : a.specialisationName
}

export function activeProgress(a: ActiveItem): string | null {
  return a.progressCurrent !== null && a.progressTotal !== null ? `${a.progressCurrent} of ${a.progressTotal}` : null
}
