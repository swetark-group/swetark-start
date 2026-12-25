import { describe, expect, it } from 'vitest'
import { hasSignals, suggestCourses, type MatchPerson } from './match'

const catalogue = [
  { id: 'book', name: 'Bookkeeping', field: 'Finance and accounting' },
  { id: 'tally', name: 'Tally', field: 'Finance and accounting' },
  { id: 'sales', name: 'Field sales', field: 'Sales and marketing' },
  { id: 'talk', name: 'Verbal communication', field: 'Communication and language' },
]
const courses = [
  { id: 'a', name: 'Accounts course', skillIds: ['book', 'tally'] },
  { id: 's', name: 'Sales course', skillIds: ['sales'] },
  { id: 'c', name: 'Speaking course', skillIds: ['talk'] },
  { id: 'n', name: 'Untagged course', skillIds: [] },
]
const nobody: MatchPerson = { answers: [], education: [], skillIds: [] }
const names = (p: MatchPerson) => suggestCourses(p, courses, catalogue).map((s) => s.name)

describe('suggestCourses', () => {
  it('suggests nothing when the person has told us nothing', () => {
    expect(hasSignals(nobody)).toBe(false)
    expect(names(nobody)).toEqual([])
  })

  it('uses Know Yourself answers and says why', () => {
    const [first] = suggestCourses(
      { ...nobody, answers: [{ code: 'AD04.02.03', label: 'Accounting' }] },
      courses,
      catalogue,
    )
    expect(first!.name).toBe('Accounts course')
    expect(first!.reasons).toEqual(['You chose “Accounting” in Know Yourself'])
    expect(first!.newSkills).toEqual(['Bookkeeping', 'Tally'])
  })

  it('uses passport education', () => {
    expect(names({ ...nobody, education: ['B.Com, Gujarat University'] })).toEqual(['Accounts course'])
  })

  it('builds on skills held and leaves out a course that adds nothing new', () => {
    expect(names({ ...nobody, skillIds: ['book'] })).toEqual(['Accounts course'])
    expect(names({ ...nobody, skillIds: ['book', 'tally'] })).toEqual([])
  })

  it('supports a job goal', () => {
    expect(names({ ...nobody, answers: [{ code: 'AD02.01.03', label: 'Find a job' }] })).toEqual([
      'Speaking course',
    ])
  })

  it('drops a course that is mostly something the person would rather avoid', () => {
    const answers = [
      { code: 'AD05.01.08', label: 'Marketing' },
      { code: 'AD04.04.04', label: 'Sales' },
    ]
    expect(names({ ...nobody, answers })).toEqual([])
  })
})
