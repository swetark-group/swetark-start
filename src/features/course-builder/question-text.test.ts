import { describe, expect, it } from 'vitest'
import { isWholeCourse } from '@/features/course-builder/question-text'

describe('isWholeCourse', () => {
  it('is true for one chapter named like the course (ignoring case and spaces)', () => {
    expect(isWholeCourse('Fire Safety', [{ title: ' fire safety ' }])).toBe(true)
  })
  it('is false with real chapters, no chapters, or a differently named single chapter', () => {
    expect(isWholeCourse('Fire Safety', [])).toBe(false)
    expect(isWholeCourse('Fire Safety', [{ title: 'Fire Safety' }, { title: 'Extinguishers' }])).toBe(false)
    expect(isWholeCourse('Fire Safety', [{ title: 'Basics' }])).toBe(false)
  })
})
