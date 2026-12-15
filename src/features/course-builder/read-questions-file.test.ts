import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { parseCsv, toQuestions } from '@/features/exam/csv'
import { readQuestionsFile } from '@/features/course-builder/read-questions-file'

// In the browser Vite supplies the browser builds and the worker URL; in these tests use the matching Node-safe files.
// @ts-expect-error the browser build ships without type declarations
vi.mock('mammoth', async () => await import('mammoth/mammoth.browser.js'))
vi.mock('pdfjs-dist', async () => await import('pdfjs-dist/legacy/build/pdf.mjs'))
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({
  default: `${process.cwd()}/node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs`,
}))

const open = (name: string) =>
  new File([readFileSync(`${process.cwd()}/src/features/course-builder/fixtures/${name}`)], name)

describe('readQuestionsFile (synthetic sample files)', () => {
  for (const name of ['sample-mcq.xlsx', 'sample-mcq.docx', 'sample-mcq.pdf']) {
    it(`reads ${name} into valid questions`, async () => {
      const { text } = await readQuestionsFile(open(name))
      const { questions, errors } = toQuestions(parseCsv(text))
      expect(errors).toEqual([])
      expect(questions.length).toBeGreaterThanOrEqual(2)
      expect(questions[0]?.prompt).toBe('What is 2 + 2?')
      expect(questions[0]?.options.findIndex((o) => o.correct)).toBe(1)
      expect(questions[1]?.options.findIndex((o) => o.correct)).toBe(0)
    })
  }

  it('refuses a PDF with no readable text', async () => {
    await expect(readQuestionsFile(open('scanned-like.pdf'))).rejects.toThrow(/scan or photo/)
  })

  it('refuses unsupported and legacy files', async () => {
    await expect(readQuestionsFile(new File(['x'], 'a.xls'))).rejects.toThrow(/\.xlsx/)
    await expect(readQuestionsFile(new File(['x'], 'a.png'))).rejects.toThrow(/Use a/)
  })
})
