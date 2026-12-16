import { describe, expect, it } from 'vitest'
import { activeKindLabel, activeProgress, activeWhere } from '../resources'
import type { ActiveItem } from '../types'

function active(overrides: Partial<ActiveItem> = {}): ActiveItem {
  return {
    kind: 'RESOURCE', id: 1, title: 'Linear Algebra Done Right', resourceType: 'BOOK',
    specialisationId: 2, specialisationName: 'Basic', topicId: 3, topicName: 'Linear Algebra',
    progressCurrent: 4, progressTotal: 12, ...overrides,
  }
}

describe('active items', () => {
  it('labels a resource by its type and a project as a project', () => {
    expect(activeKindLabel(active())).toBe('Book')
    expect(activeKindLabel(active({ kind: 'PROJECT', resourceType: null }))).toBe('Project')
  })

  it('says where it sits: topic and specialisation, or just the specialisation', () => {
    expect(activeWhere(active())).toBe('Linear Algebra · Basic')
    expect(activeWhere(active({ topicId: null, topicName: null, specialisationName: 'Statistics' }))).toBe('Statistics')
  })

  it('shows progress only when it is set', () => {
    expect(activeProgress(active())).toBe('4 of 12')
    expect(activeProgress(active({ progressCurrent: null, progressTotal: null }))).toBeNull()
  })
})
