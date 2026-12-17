import { describe, expect, it } from 'vitest'
import { RELATION_OPTIONS, candidateProjects } from '../relations'
import type { Project } from '../types'

function project(id: number, name: string): Project {
  return {
    id, name, description: null, status: 'IDEA', categoryId: 1, categoryName: 'Home',
    taskCount: 0, createdAt: '2026-12-17T00:00:00', updatedAt: '2026-12-17T00:00:00',
  }
}

describe('relation options', () => {
  it('offers the five labels, blockers first', () => {
    expect(RELATION_OPTIONS.map((o) => o.label)).toEqual(['Blocked by', 'Blocks', 'Upgrade of', 'Upgraded by', 'Relates to'])
  })

  it('maps each label to a type and a direction from the current project', () => {
    const byKey = Object.fromEntries(RELATION_OPTIONS.map((o) => [o.key, o]))
    expect(byKey.BLOCKED_BY).toMatchObject({ type: 'BLOCKS', direction: 'INCOMING' })
    expect(byKey.BLOCKS).toMatchObject({ type: 'BLOCKS', direction: 'OUTGOING' })
    expect(byKey.UPGRADE_OF).toMatchObject({ type: 'UPGRADE', direction: 'OUTGOING' })
    expect(byKey.UPGRADED_BY).toMatchObject({ type: 'UPGRADE', direction: 'INCOMING' })
    expect(byKey.RELATES).toMatchObject({ type: 'RELATES', direction: 'OUTGOING' })
  })
})

describe('candidateProjects', () => {
  it('excludes the current project and sorts the rest by name', () => {
    const all = [project(1, 'kitchen reno'), project(2, 'House move'), project(3, 'Garden')]
    expect(candidateProjects(all, 2).map((p) => p.name)).toEqual(['Garden', 'kitchen reno'])
  })
})
