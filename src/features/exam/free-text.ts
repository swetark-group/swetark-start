/**
 * Plain text (from a Word file, a text-based PDF or a .txt file) → exam questions, and questions → CSV text.
 *
 * Expected layout, repeated for every question:
 *   1. Question text (may run over several lines)
 *   A. first option      (A–F, or 1–6, followed by "." or ")")
 *   B. second option
 *   Answer: B            ("Ans", "Correct answer" and "Key" also work; a letter or a number)
 *   Level: Hard          (optional: Basic, Intermediate or Hard; no level means Intermediate)
 *   Explanation: …       (optional)
 * An "Answer key" list at the end of the file ("1-B  2-D  3-A …") is used for questions with no Answer line.
 * Nothing is guessed: a question without a recognisable answer is reported, not imported.
 */
import { SAMPLE_QUESTION } from '@/features/exam/csv'
import { parseLevel } from '@/features/exam/csv'
import type { ImportQuestion, QuestionLevel } from '@/features/exam/csv'

const QUESTION_START = /^\s*(?:q(?:uestion)?\s*\.?\s*)?(\d{1,4})\s*[.):-]\s+(.*\S.*)$/i
const OPTION_START = /^\s*\(?([A-Fa-f]|[1-6])\s*[.)]\s+(.*\S.*)$/
const ANSWER_LINE = /^\s*(?:correct\s+)?(?:answer|ans|key)\s*(?:is)?\s*[:=-]?\s*\(?([A-Fa-f]|[1-6])\)?\b/i
const EXPLANATION_LINE = /^\s*(?:explanation|solution|reason)\s*[:-]\s*(.*)$/i
const LEVEL_LINE = /^\s*(?:level|difficulty)\s*[:=-]\s*([A-Za-z]+)\s*$/i
const KEY_HEADING = /^\s*(?:answer\s*key|answers|key)\s*:?\s*$/i
const KEY_ENTRY = /(\d{1,4})\s*[-.:)=]\s*\(?([A-Fa-f]|[1-6])\)?(?=\s|,|;|$)/g

const letterIndex = (v: string) => (/\d/.test(v) ? Number(v) - 1 : v.toLowerCase().charCodeAt(0) - 97)

interface Draft {
  number: number
  prompt: string
  options: string[]
  answer: number | null
  explanation: string
  level: QuestionLevel | null
  style: 'letter' | 'digit' | null
}

export function parseFreeText(input: string): { questions: ImportQuestion[]; errors: string[] } {
  const lines = input
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ''))
  const drafts: Draft[] = []
  const key = new Map<number, number>()
  let current: Draft | null = null
  let part: 'prompt' | 'option' | 'explanation' = 'prompt'
  let inKey = false

  for (const line of lines) {
    if (!line.trim()) continue
    if (KEY_HEADING.test(line)) {
      inKey = true
      current = null
      continue
    }
    if (inKey) {
      for (const m of line.matchAll(KEY_ENTRY)) key.set(Number(m[1]), letterIndex(m[2] ?? ''))
      continue
    }
    // An option is only an option inside a question, and only once a question text exists.
    const opt = current && current.prompt ? OPTION_START.exec(line) : null
    const q = QUESTION_START.exec(line)
    if (opt && current) {
      const style = /\d/.test(opt[1] ?? '') ? 'digit' : 'letter'
      // Options must come in order (A, B, C…), in one style, so a numbered question is not mistaken for an option.
      const nextQuestion =
        q && current.options.length >= 2 && Number(q[1]) === current.number + 1 && style === 'digit'
      if (
        !nextQuestion &&
        (current.style === null || current.style === style) &&
        letterIndex(opt[1] ?? '') === current.options.length
      ) {
        current.style = style
        current.options.push((opt[2] ?? '').trim())
        part = 'option'
        continue
      }
    }
    const ans = current ? ANSWER_LINE.exec(line) : null
    if (ans && current) {
      current.answer = letterIndex(ans[1] ?? '')
      part = 'prompt'
      continue
    }
    const lvl = current ? LEVEL_LINE.exec(line) : null
    if (lvl && current) {
      current.level = parseLevel(lvl[1] ?? '')
      part = 'prompt'
      continue
    }
    const exp = current ? EXPLANATION_LINE.exec(line) : null
    if (exp && current) {
      current.explanation = (exp[1] ?? '').trim()
      part = 'explanation'
      continue
    }
    if (q && (!current || current.options.length >= 2 || current.answer !== null)) {
      current = {
        number: Number(q[1]),
        prompt: (q[2] ?? '').trim(),
        options: [],
        answer: null,
        explanation: '',
        level: null,
        style: null,
      }
      drafts.push(current)
      part = 'prompt'
      continue
    }
    // Continuation of the previous line.
    if (current) {
      const text = line.trim()
      if (part === 'option' && current.options.length > 0)
        current.options[current.options.length - 1] += ' ' + text
      else if (part === 'explanation') current.explanation += ' ' + text
      else current.prompt += ' ' + text
    }
  }

  const errors: string[] = []
  const questions: ImportQuestion[] = []
  if (drafts.length === 0)
    return {
      questions,
      errors: [
        'No questions were found. Number each question (1. …), list options as A. B. C. D., and add an "Answer: B" line.',
      ],
    }
  for (const d of drafts) {
    const answer = d.answer ?? key.get(d.number) ?? null
    if (d.options.length < 2) {
      errors.push(`Question ${d.number}: fewer than two options were found.`)
      continue
    }
    if (answer === null || answer < 0 || answer >= d.options.length) {
      errors.push(`Question ${d.number}: no valid answer was found (add "Answer: B").`)
      continue
    }
    questions.push({
      prompt: d.prompt,
      marks: 1,
      ...(d.level ? { level: d.level } : {}),
      ...(d.explanation ? { explanation: d.explanation } : {}),
      options: d.options.map((text, i) => ({ text, correct: i === answer })),
    })
  }
  return { questions, errors }
}

const cell = (v: string) => `"${v.replace(/"/g, '""')}"`

/** Questions → the CSV layout the importer and the editable text box use (up to 6 options). */
export function questionsToCsv(questions: ImportQuestion[]): string {
  const head =
    'question,option_1,option_2,option_3,option_4,option_5,option_6,correct,level,marks,explanation'
  const rows = questions.map((q) => {
    const opts = q.options.slice(0, 6).map((o) => o.text)
    while (opts.length < 6) opts.push('')
    const correct = q.options.findIndex((o) => o.correct) + 1
    return [q.prompt, ...opts, String(correct), q.level ?? '', String(q.marks), q.explanation ?? '']
      .map(cell)
      .join(',')
  })
  return [head, ...rows].join('\n') + '\n'
}

/** A table (rows of cells, first row = headings) → CSV text. */
export function rowsToCsv(rows: unknown[][]): string {
  return (
    rows
      .map((r) =>
        r
          .map((v) => {
            const s = v instanceof Date ? v.toISOString() : v == null ? '' : String(v)
            return cell(s)
          })
          .join(','),
      )
      .join('\n') + '\n'
  )
}

/** Layout for Word, PDF and text files. The sample question is skipped on import, like the CSV sample row. */
export const TEXT_TEMPLATE = `1. ${SAMPLE_QUESTION}
A. First option
B. Second option
C. Third option
D. Fourth option
Answer: B
Level: Basic
Explanation: Optional explanation shown after the exam

2. Write the next question here
A. First option
B. Second option
C. Third option
D. Fourth option
Answer: C
Level: Hard
`
