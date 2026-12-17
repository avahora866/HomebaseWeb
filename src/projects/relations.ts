import type { Project, RelationDirection, RelationType } from './types'

export interface RelationOption {
  key: string
  label: string
  type: RelationType
  direction: RelationDirection
}

/** Each way a link can read from the current project — the same labels the backend returns. */
export const RELATION_OPTIONS: RelationOption[] = [
  { key: 'BLOCKED_BY', label: 'Blocked by', type: 'BLOCKS', direction: 'INCOMING' },
  { key: 'BLOCKS', label: 'Blocks', type: 'BLOCKS', direction: 'OUTGOING' },
  { key: 'UPGRADE_OF', label: 'Upgrade of', type: 'UPGRADE', direction: 'OUTGOING' },
  { key: 'UPGRADED_BY', label: 'Upgraded by', type: 'UPGRADE', direction: 'INCOMING' },
  { key: 'RELATES', label: 'Relates to', type: 'RELATES', direction: 'OUTGOING' },
]

/** Projects the current one can be linked to: every other project, by name. */
export function candidateProjects(projects: Project[], currentId: number): Project[] {
  return projects
    .filter((p) => p.id !== currentId)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}
