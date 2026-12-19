import { describe, expect, it } from 'vitest'
import { parseCsv, toQuestions } from './csv'

const header = 'question,option_1,option_2,option_3,option_4,correct,marks,explanation'

describe('parseCsv', () => {
  it('handles quotes, embedded commas, escaped quotes and CRLF', () => {
    const rows = parseCsv('a,b\r\n"x, y","say ""hi"""\r\n')
    expect(rows).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
    ])
  })
  it('detects semicolon and tab delimiters and strips a BOM', () => {
    expect(parseCsv('﻿a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
    expect(parseCsv('a\tb\n1\t2')[1]).toEqual(['1', '2'])
  })
  it('keeps newlines inside quoted cells', () => {
    expect(parseCsv('a\n"line1\nline2"')[1]).toEqual(['line1\nline2'])
  })
})

describe('toQuestions', () => {
  it('builds questions with the right option marked correct, by number or letter', () => {
    const { questions, errors } = toQuestions(parseCsv(`${header}\nQ1,A,B,C,D,2,2,Because\nQ2,A,B,,,a,,`))
    expect(errors).toEqual([])
    expect(questions[0]?.options.map((o) => o.correct)).toEqual([false, true, false, false])
    expect(questions[0]?.marks).toBe(2)
    expect(questions[0]?.explanation).toBe('Because')
    expect(questions[1]?.options).toHaveLength(2)
    expect(questions[1]?.options[0]?.correct).toBe(true)
    expect(questions[1]?.marks).toBe(1)
  })
  it('reports each bad row without dropping the good ones', () => {
    const { questions, errors } = toQuestions(
      parseCsv(`${header}\n,A,B,,,1,1,\nQ,A,,,,1,1,\nQ,A,B,,,3,1,\nQ,A,B,,,1,0,\nGood,A,B,,,2,1,`),
    )
    expect(questions).toHaveLength(1)
    expect(errors).toHaveLength(4)
    expect(errors[0] ?? '').toContain('Row 2')
  })
  it('rejects a file without the required columns', () => {
    expect(toQuestions(parseCsv('foo,bar\n1,2')).errors.length).toBeGreaterThan(0)
  })
})

describe('template sample row', () => {
  it('is skipped, not imported as a question', async () => {
    const { CSV_TEMPLATE } = await import('@/features/exam/csv')
    const csv = CSV_TEMPLATE + 'Real question?,Yes,No,,,1,Hard,1,\n'
    const { questions, errors } = toQuestions(parseCsv(csv))
    expect(errors).toEqual([])
    expect(questions.map((q) => q.prompt)).toEqual(['Real question?'])
  })
})

describe('question levels', () => {
  const head = 'question,option_1,option_2,option_3,option_4,correct,level,marks,explanation'
  it('reads Basic, Intermediate and Hard in any case, and the common alternatives', async () => {
    const { parseLevel } = await import('@/features/exam/csv')
    expect(['Basic', 'INTERMEDIATE', 'hard', ' Easy ', 'Medium', 'Difficult'].map(parseLevel)).toEqual([
      'basic',
      'intermediate',
      'hard',
      'basic',
      'intermediate',
      'hard',
    ])
    expect(parseLevel('expert')).toBeNull()
  })
  it('puts the level on each question', () => {
    const { questions, errors, warnings } = toQuestions(
      parseCsv(`${head}\nQ1,A,B,,,1,Basic,1,\nQ2,A,B,,,2,Hard,1,\nQ3,A,B,,,1,intermediate,1,`),
    )
    expect(errors).toEqual([])
    expect(warnings).toEqual([])
    expect(questions.map((q) => q.level)).toEqual(['basic', 'hard', 'intermediate'])
  })
  it('refuses a level that is not one of the three, naming the row', () => {
    const { questions, errors } = toQuestions(parseCsv(`${head}\nQ1,A,B,,,1,Tough,1,\nQ2,A,B,,,1,Hard,1,`))
    expect(questions).toHaveLength(1)
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('Row 2')
    expect(errors[0]).toContain('Basic, Intermediate or Hard')
  })
  it('warns, but still imports, when the level is blank or the column is missing', () => {
    const blank = toQuestions(parseCsv(`${head}\nQ1,A,B,,,1,,1,\nQ2,A,B,,,1,Hard,1,`))
    expect(blank.errors).toEqual([])
    expect(blank.questions[0]?.level).toBeUndefined()
    expect(blank.warnings[0]).toContain('1 question(s) have no level')
    const none = toQuestions(parseCsv('question,option_1,option_2,correct\nQ1,A,B,1'))
    expect(none.errors).toEqual([])
    expect(none.warnings[0]).toContain('no "level" column')
  })
  it('the CSV template has a level column', async () => {
    const { CSV_TEMPLATE } = await import('@/features/exam/csv')
    expect(CSV_TEMPLATE.split('\n')[0]).toContain(',level,')
  })
})
