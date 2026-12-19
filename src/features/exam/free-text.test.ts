import { describe, expect, it } from 'vitest'
import { parseCsv, toQuestions } from '@/features/exam/csv'
import { TEXT_TEMPLATE, parseFreeText, questionsToCsv, rowsToCsv } from '@/features/exam/free-text'

const SAMPLE = `Chapter 1 quiz
1. What is 2 + 2?
A. 3
B. 4
C. 5
D. 6
Answer: B
Explanation: Basic addition.

2) Which is a prime number
that is also even?
(a) 1
(b) 2
(c) 4
(d) 9
Correct answer: b

Q3. Capital of France?
A) Paris
B) Rome
Ans: A
`

describe('parseFreeText', () => {
  it('reads numbered questions, lettered options, answers and explanations', () => {
    const { questions, errors } = parseFreeText(SAMPLE)
    expect(errors).toEqual([])
    expect(questions).toHaveLength(3)
    expect(questions[0]?.prompt).toBe('What is 2 + 2?')
    expect(questions[0]?.options.map((o) => o.correct)).toEqual([false, true, false, false])
    expect(questions[0]?.explanation).toBe('Basic addition.')
    expect(questions[1]?.prompt).toBe('Which is a prime number that is also even?')
    expect(questions[1]?.options[1]?.correct).toBe(true)
    expect(questions[2]?.options).toHaveLength(2)
  })

  it('does not swallow the next numbered question as an option', () => {
    const text = '1. One?\nA. a\nB. b\nC. c\nD. d\nAnswer: A\n5. Five?\nA. x\nB. y\nAnswer: B\n'
    const { questions } = parseFreeText(text)
    expect(questions.map((q) => q.prompt)).toEqual(['One?', 'Five?'])
  })

  it('uses an answer key at the end when a question has no Answer line', () => {
    const text = '1. First?\nA. a\nB. b\n2. Second?\nA. c\nB. d\nAnswer key\n1-B 2-A\n'
    const { questions, errors } = parseFreeText(text)
    expect(errors).toEqual([])
    expect(questions[0]?.options[1]?.correct).toBe(true)
    expect(questions[1]?.options[0]?.correct).toBe(true)
  })

  it('reports questions it cannot import instead of guessing', () => {
    const { questions, errors } = parseFreeText('1. No answer?\nA. a\nB. b\n2. Only one?\nA. a\nAnswer: A\n')
    expect(questions).toHaveLength(0)
    expect(errors).toHaveLength(2)
    expect(errors[0]).toMatch(/Question 1/)
    expect(errors[1]).toMatch(/Question 2/)
  })

  it('says so when no questions are found', () => {
    expect(parseFreeText('just some notes\nno questions').errors[0]).toMatch(/No questions were found/)
  })
})

describe('conversion to CSV', () => {
  it('round-trips through the CSV importer', () => {
    const { questions } = parseFreeText(SAMPLE)
    const back = toQuestions(parseCsv(questionsToCsv(questions)))
    expect(back.errors).toEqual([])
    expect(back.questions).toEqual(questions)
  })

  it('turns spreadsheet rows into CSV text, quoting commas and quotes', () => {
    const csv = rowsToCsv([
      ['question', 'option_1', 'option_2', 'correct'],
      ['Say "hi", ok?', 'Yes', 'No', 1],
    ])
    const { questions, errors } = toQuestions(parseCsv(csv))
    expect(errors).toEqual([])
    expect(questions[0]?.prompt).toBe('Say "hi", ok?')
  })
})

describe('Word / PDF template', () => {
  it('is read by the importer: the sample question is skipped, the second question is imported', () => {
    const parsed = parseFreeText(TEXT_TEMPLATE)
    expect(parsed.errors).toEqual([])
    const { questions } = toQuestions(parseCsv(questionsToCsv(parsed.questions)))
    expect(questions).toHaveLength(1)
    expect(questions[0]?.options.findIndex((o) => o.correct)).toBe(2)
  })
})

describe('level lines', () => {
  it('reads a "Level:" line and writes it to the CSV', () => {
    const { questions, errors } = parseFreeText(
      '1. First question\nA. One\nB. Two\nAnswer: B\nLevel: Hard\n\n2. Second question\nA. One\nB. Two\nAnswer: A\n',
    )
    expect(errors).toEqual([])
    expect(questions.map((q) => q.level)).toEqual(['hard', undefined])
    expect(questionsToCsv(questions).split('\n')[0]).toContain(',level,')
    expect(questionsToCsv(questions)).toContain('"hard"')
  })
})
