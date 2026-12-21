import { describe, expect, it } from 'vitest'
import { fieldOfSkill, groupSkills, OTHER_SKILLS_ID } from './skills'

const records = [
  { id: 'f1', name: 'Computer and office tools', parent_id: null },
  { id: 's1', name: 'Microsoft Excel', parent_id: 'f1' },
  { id: 's2', name: 'Microsoft PowerPoint', parent_id: 'f1' },
  { id: 'f2', name: 'Communication', parent_id: null },
  { id: 's3', name: 'Public speaking', parent_id: 'f2' },
  { id: 'x1', name: 'Welding', parent_id: null },
]

describe('groupSkills', () => {
  it('groups skills under their field and sorts everything by name', () => {
    const g = groupSkills(records)
    expect(g.map((x) => x.name)).toEqual(['Communication', 'Computer and office tools', 'Other skills'])
    expect(g[1]!.skills.map((s) => s.name)).toEqual(['Microsoft Excel', 'Microsoft PowerPoint'])
  })
  it('never offers a field itself as a skill', () => {
    const ids = groupSkills(records).flatMap((g) => g.skills.map((s) => s.id))
    expect(ids).not.toContain('f1')
    expect(ids).not.toContain('f2')
  })
  it('puts a skill without a field into Other skills, last', () => {
    const g = groupSkills(records)
    expect(g.at(-1)!.id).toBe(OTHER_SKILLS_ID)
    expect(g.at(-1)!.skills.map((s) => s.name)).toEqual(['Welding'])
  })
  it('handles an empty catalogue', () => {
    expect(groupSkills([])).toEqual([])
  })
})

describe('fieldOfSkill', () => {
  it('names the field of each skill', () => {
    const m = fieldOfSkill(records)
    expect(m.get('s1')).toBe('Computer and office tools')
    expect(m.get('s3')).toBe('Communication')
    expect(m.has('x1')).toBe(false)
  })
})
