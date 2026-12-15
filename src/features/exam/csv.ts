/** CSV → exam questions. No dependency: handles quotes, CRLF, BOM and comma / semicolon / tab delimiters. */

export interface ImportQuestion {
  prompt: string
  marks: number
  explanation?: string
  options: { text: string; correct: boolean }[]
}

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, '')
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const count = (c: string) => firstLine.split(c).length - 1
  const delimiter = count('\t') > 0 ? '\t' : count(';') > count(',') ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += ch
    } else if (ch === '"') {
      quoted = true
    } else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      cell = ''
      rows.push(row)
      row = []
    } else cell += ch
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

const optionIndex = (header: string): number | null => {
  const m = /^option[\s_-]*([1-6a-f])$/i.exec(header.trim())
  if (!m) return null
  const v = (m[1] ?? '').toLowerCase()
  return /\d/.test(v) ? Number(v) - 1 : v.charCodeAt(0) - 97
}

/**
 * Columns: question, option_1…option_6 (or option_a…option_f), correct (1-6 or A-F), marks (optional), explanation (optional).
 * Returns the questions that are valid plus a message for every row that is not.
 */
export function toQuestions(rows: string[][]): { questions: ImportQuestion[]; errors: string[] } {
  const errors: string[] = []
  const questions: ImportQuestion[] = []
  if (rows.length < 2)
    return { questions, errors: ['The file needs a header row and at least one question.'] }
  const header = (rows[0] ?? []).map((h) => h.trim().toLowerCase())
  const qCol = header.findIndex((h) => h === 'question' || h === 'prompt')
  const correctCol = header.findIndex((h) => h === 'correct' || h === 'answer')
  const marksCol = header.findIndex((h) => h === 'marks' || h === 'mark')
  const expCol = header.findIndex((h) => h === 'explanation')
  const optCols = header
    .map((h, c) => ({ c, idx: optionIndex(h) }))
    .filter((x): x is { c: number; idx: number } => x.idx !== null)
  if (qCol < 0) errors.push('Missing a "question" column.')
  if (correctCol < 0) errors.push('Missing a "correct" column.')
  if (optCols.length < 2) errors.push('Needs at least two option columns (option_1, option_2, …).')
  if (errors.length > 0) return { questions, errors }

  rows.slice(1).forEach((r, i) => {
    const line = i + 2
    const prompt = (r[qCol] ?? '').trim()
    // The downloadable template contains one example row; it is never imported as a real question.
    if (prompt === SAMPLE_QUESTION) return
    const options = optCols
      .map((o) => ({ idx: o.idx, text: (r[o.c] ?? '').trim() }))
      .filter((o) => o.text !== '')
      .sort((a, b) => a.idx - b.idx)
    if (!prompt) return void errors.push(`Row ${line}: the question is empty.`)
    if (options.length < 2) return void errors.push(`Row ${line}: needs at least two options.`)
    const raw = (r[correctCol] ?? '').trim().toLowerCase()
    const want = /^\d$/.test(raw) ? Number(raw) - 1 : /^[a-f]$/.test(raw) ? raw.charCodeAt(0) - 97 : -1
    const at = options.findIndex((o) => o.idx === want)
    if (at < 0)
      return void errors.push(`Row ${line}: "correct" must be the number or letter of a filled option.`)
    const marks = marksCol >= 0 && (r[marksCol] ?? '').trim() !== '' ? Number(r[marksCol]) : 1
    if (!Number.isFinite(marks) || marks <= 0 || marks > 100)
      return void errors.push(`Row ${line}: marks must be between 0 and 100.`)
    const explanation = expCol >= 0 ? (r[expCol] ?? '').trim() : ''
    questions.push({
      prompt,
      marks,
      ...(explanation ? { explanation } : {}),
      options: options.map((o, k) => ({ text: o.text, correct: k === at })),
    })
  })
  return { questions, errors }
}

export const SAMPLE_QUESTION = 'Sample question: which option is correct?'

export const CSV_TEMPLATE =
  'question,option_1,option_2,option_3,option_4,correct,marks,explanation\n' +
  `"${SAMPLE_QUESTION}","First option","Second option","Third option","Fourth option",2,1,"Optional explanation shown after the exam"\n`
