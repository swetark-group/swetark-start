import { describe, expect, it } from 'vitest'
import {
  firstUnansweredIndex,
  flattenQuestions,
  isAnswered,
  percentLabel,
  selectedOther,
  toggleSelection,
} from './logic'
import type { AdOption, AdQuestion, AdSection } from './types'

const opt = (id: string, extra: Partial<AdOption> = {}): AdOption => ({
  id,
  code: id,
  label: id,
  position: 1,
  is_other: false,
  is_exclusive: false,
  ...extra,
})
const q = (
  id: string,
  selection: 'single' | 'multiple',
  options: AdOption[],
  answered: string[] = [],
): AdQuestion => ({
  id,
  code: id,
  prompt: id,
  selection,
  position: 1,
  options,
  answer: answered.length
    ? { status: 'answered', option_ids: answered, other_text: null, last_modified_at: '2027-01-01T00:00:00Z' }
    : null,
})

describe('toggleSelection', () => {
  const multi = q('m', 'multiple', [
    opt('a'),
    opt('b'),
    opt('none', { is_exclusive: true }),
    opt('other', { is_other: true }),
  ])
  it('adds and removes choices in a multiple-choice question', () => {
    expect(toggleSelection(multi, [], 'a')).toEqual(['a'])
    expect(toggleSelection(multi, ['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleSelection(multi, ['a', 'b'], 'a')).toEqual(['b'])
  })
  it('lets None stand alone and drops it when something else is chosen', () => {
    expect(toggleSelection(multi, ['a', 'b'], 'none')).toEqual(['none'])
    expect(toggleSelection(multi, ['none'], 'b')).toEqual(['b'])
  })
  it('keeps one answer in a single-choice question and allows un-choosing it', () => {
    const single = q('s', 'single', [opt('x'), opt('y')])
    expect(toggleSelection(single, ['x'], 'y')).toEqual(['y'])
    expect(toggleSelection(single, ['y'], 'y')).toEqual([])
  })
  it('ignores an option that is not in the question', () => {
    expect(toggleSelection(multi, ['a'], 'zzz')).toEqual(['a'])
  })
  it('finds the Other answer when it is selected', () => {
    expect(selectedOther(multi, ['a'])).toBeUndefined()
    expect(selectedOther(multi, ['a', 'other'])?.id).toBe('other')
  })
})

describe('resuming and progress helpers', () => {
  const sections: AdSection[] = [
    { id: 's2', code: 'AD02', title: 'Two', position: 2, questions: [q('q3', 'single', [opt('a')])] },
    {
      id: 's1',
      code: 'AD01',
      title: 'One',
      position: 1,
      questions: [q('q1', 'single', [opt('a')], ['a']), q('q2', 'single', [opt('a')])],
    },
  ]
  it('reads questions in section order', () => {
    expect(flattenQuestions(sections).map((x) => x.question.id)).toEqual(['q1', 'q2', 'q3'])
  })
  it('resumes at the first unanswered question', () => {
    expect(firstUnansweredIndex(sections)).toBe(1)
  })
  it('starts from the top when everything is answered', () => {
    const done = sections.map((s) => ({
      ...s,
      questions: s.questions.map((x) => q(x.id, 'single', x.options, ['a'])),
    }))
    expect(firstUnansweredIndex(done)).toBe(0)
  })
  it('counts only answered questions, not skipped ones', () => {
    const skipped: AdQuestion = {
      ...q('k', 'single', [opt('a')]),
      answer: { status: 'skipped', option_ids: [], other_text: null, last_modified_at: '' },
    }
    expect(isAnswered(skipped)).toBe(false)
  })
  it('shows a rounded percentage', () => {
    expect(percentLabel({ percent: 2.78 })).toBe('3%')
    expect(percentLabel(null)).toBe('0%')
  })
})
