import type { ProjectStatus } from '../projects/types'

export interface FieldCapabilities {
  allowsPrerequisites: boolean
  allowsSuggestedOrder: boolean
  allowsLogs: boolean
  allowsProjectLinks: boolean
  /** null = unlimited, 0 = flat (topics can't have subtopics), n = n levels below a top-level topic */
  maxNestingDepth: number | null
}

export interface SpecialisationSummary {
  id: number
  name: string
  basic: boolean
  /** Decimal average of the top-level topics; null = nothing rated yet */
  rollupRating: number | null
  ratedLeafCount: number
  leafCount: number
}

export interface LearningField {
  id: number
  name: string
  capabilities: FieldCapabilities
  specialisations: SpecialisationSummary[]
  /** In Progress resources and linked projects anywhere in the field, in display order */
  active: ActiveItem[]
}

/** Something In Progress in a field: a resource, or a linked project whose own status is In Progress. */
export interface ActiveItem {
  kind: 'RESOURCE' | 'PROJECT'
  /** Resource id, or project id for a project */
  id: number
  title: string
  /** null for a project */
  resourceType: ResourceType | null
  specialisationId: number
  specialisationName: string
  /** null when it sits on the specialisation itself */
  topicId: number | null
  topicName: string | null
  progressCurrent: number | null
  progressTotal: number | null
}

export interface FieldInput {
  name: string
  capabilities: FieldCapabilities
}

export interface ProjectLink {
  id: number
  projectId: number
  projectName: string
  projectStatus: ProjectStatus
}

export type ResourceType = 'COURSE' | 'BOOK' | 'VIDEO' | 'ARTICLE' | 'OTHER'
export type ResourceStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'DROPPED'

/** Something being learned from — a course, book, video or article. Informational only. */
export interface LearningResource {
  id: number
  title: string
  type: ResourceType
  url: string | null
  status: ResourceStatus
  /** "4 of 12" — both null, or both set */
  progressCurrent: number | null
  progressTotal: number | null
  notes: string | null
  createdAt: string
}

export interface ResourceInput {
  title: string
  type: ResourceType
  url: string | null
  status: ResourceStatus
  progressCurrent: number | null
  progressTotal: number | null
  notes: string | null
}

export interface TopicLog {
  id: number
  createdAt: string
  note: string
}

export interface Topic {
  id: number
  parentTopicId: number | null
  name: string
  description: string | null
  suggestedOrder: number | null
  /** Stored 1–5 rating — only ever set on a leaf */
  confidenceRating: number | null
  /** What to display: a leaf's own rating or the decimal average derived from its subtopics */
  effectiveRating: number | null
  /** Has subtopics, so the rating is read-only */
  derived: boolean
  depth: number
  prerequisiteIds: number[]
  /** Newest first */
  logs: TopicLog[]
  projectLinks: ProjectLink[]
  /** Oldest first */
  resources: LearningResource[]
  createdAt: string
}

/** A full replace — leaving description null clears it. */
export interface TopicInput {
  name: string
  description: string | null
  parentTopicId: number | null
  suggestedOrder: number | null
  confidenceRating: number | null
}

export interface SpecialisationDetail {
  id: number
  fieldId: number
  fieldName: string
  name: string
  basic: boolean
  capabilities: FieldCapabilities
  rollupRating: number | null
  ratedLeafCount: number
  leafCount: number
  /** Depth-first, siblings in display order */
  topics: Topic[]
  /** Links on the specialisation itself — topic links are on each topic */
  projectLinks: ProjectLink[]
  /** Resources on the specialisation itself — topic resources are on each topic */
  resources: LearningResource[]
}
