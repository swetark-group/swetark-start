import { describe, expect, it } from 'vitest'
import { questionMark } from './question-mark'

describe('questionMark', () => {
  it('is red when marked for review without an answer', () => {
    expect(questionMark(false, true)).toBe('review_unanswered')
  })
  it('is blue when marked for review and answered', () => {
    expect(questionMark(true, true)).toBe('review')
  })
  it('is green when only answered, plain when neither', () => {
    expect(questionMark(true, false)).toBe('answered')
    expect(questionMark(false, false)).toBe('none')
  })
})
