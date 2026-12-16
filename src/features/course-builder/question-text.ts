import { CSV_TEMPLATE, parseCsv, toQuestions } from '@/features/exam/csv'
import { TEXT_TEMPLATE } from '@/features/exam/free-text'

export function parseQuestionText(text: string) {
  return text.trim() ? toQuestions(parseCsv(text)) : null
}

function download(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function downloadCsvTemplate() {
  download(CSV_TEMPLATE, 'text/csv', 'stdp-mcq-template.csv')
}

/** For Word and PDF: the person fills it in, then saves it as .docx or "Save as PDF" and uploads it. */
export function downloadTextTemplate() {
  download(TEXT_TEMPLATE, 'text/plain', 'stdp-mcq-word-pdf-template.txt')
}

/**
 * A course "without chapters" keeps its one PDF and its MCQs in a single hidden chapter that carries the course's name.
 * No separate setting exists: a course with exactly one chapter named like the course is shown without chapters.
 */
export function isWholeCourse(courseName: string, chapters: { title: string }[]): boolean {
  return (
    chapters.length === 1 &&
    (chapters[0]?.title ?? '').trim().toLowerCase() === courseName.trim().toLowerCase()
  )
}
