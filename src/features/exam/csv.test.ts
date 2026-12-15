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
    const csv = CSV_TEMPLATE + 'Real question?,Yes,No,,,1,1,\n'
    const { questions, errors } = toQuestions(parseCsv(csv))
    expect(errors).toEqual([])
    expect(questions.map((q) => q.prompt)).toEqual(['Real question?'])
  })
})
